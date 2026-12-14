import { GoogleGenAI } from '@google/genai';
import { Bug } from '../models/Bug.js';
import { DebugHistory } from '../models/DebugHistory.js';
import { ApiError } from '../utils/ApiError.js';
import { env, updateRuntimeEnv } from '../config/env.js';
import cloudinary, {
  isCloudinaryConfigured,
  refreshCloudinaryConfig,
} from '../config/cloudinary.js';
import {
  fetchSentryIssues,
  fetchSentryIssueLatestEvent,
} from '../services/sentryService.js';
import {
  createGitHubIssue,
  fetchGitHubPullRequests,
} from '../services/githubService.js';
import { sendBugNotificationEmail } from '../services/emailService.js';

const isConfigured = (val) => Boolean(val && !val.startsWith('your_'));

export const getIntegrationStatus = (_req, res) => {
  res.json({
    success: true,
    integrations: {
      gemini: isConfigured(env.geminiApiKey),
      sentry:
        isConfigured(env.sentryAuthToken) &&
        isConfigured(env.sentryOrg) &&
        isConfigured(env.sentryProject),
      github:
        isConfigured(env.githubToken) &&
        isConfigured(env.githubOwner) &&
        isConfigured(env.githubRepo),
      cloudinary: isCloudinaryConfigured(),
      resend: isConfigured(env.resendApiKey),
    },
    configMeta: {
      geminiModel: env.geminiModel,
      sentryOrg: isConfigured(env.sentryOrg) ? env.sentryOrg : '',
      sentryProject: isConfigured(env.sentryProject) ? env.sentryProject : '',
      githubOwner: isConfigured(env.githubOwner) ? env.githubOwner : '',
      githubRepo: isConfigured(env.githubRepo) ? env.githubRepo : '',
      cloudinaryCloudName: isConfigured(env.cloudinaryCloudName)
        ? env.cloudinaryCloudName
        : '',
      emailFrom: env.emailFrom,
    },
  });
};

export const updateIntegrationConfig = async (req, res, next) => {
  try {
    await updateRuntimeEnv(req.body);
    refreshCloudinaryConfig();
    return getIntegrationStatus(req, res);
  } catch (error) {
    next(error);
  }
};

export const testIntegrationProvider = async (req, res, next) => {
  try {
    const { provider } = req.params;

    if (provider === 'gemini') {
      if (!isConfigured(env.geminiApiKey)) {
        return next(new ApiError(400, 'GEMINI_API_KEY is not configured'));
      }
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      const response = await ai.models.generateContent({
        model: env.geminiModel,
        contents: 'Reply with the single word: OK',
      });
      return res.json({
        success: true,
        message: `Gemini responded: ${(response.text || 'OK').trim()}`,
      });
    }

    if (provider === 'sentry') {
      const issues = await fetchSentryIssues();
      return res.json({
        success: true,
        message: `Connected to Sentry (${issues.length} recent issues fetched)`,
      });
    }

    if (provider === 'github') {
      const pulls = await fetchGitHubPullRequests();
      return res.json({
        success: true,
        message: `Connected to GitHub (${pulls.length} open pull requests fetched)`,
      });
    }

    if (provider === 'cloudinary') {
      if (!isCloudinaryConfigured()) {
        return next(new ApiError(400, 'Cloudinary credentials are not configured'));
      }
      const ping = await cloudinary.api.ping();
      return res.json({
        success: true,
        message: `Cloudinary status: ${ping.status || 'ok'}`,
      });
    }

    if (provider === 'resend') {
      if (!isConfigured(env.resendApiKey)) {
        return next(new ApiError(400, 'RESEND_API_KEY is not configured'));
      }
      const result = await sendBugNotificationEmail({
        to: req.user.email,
        subject: 'BugTrace AI - Resend Test Notification',
        html: `<p>Hi ${req.user.name},</p><p>Your Resend email integration is active!</p>`,
      });
      if (result?.error) {
        return next(new ApiError(502, `Resend error: ${result.error.message}`));
      }
      return res.json({
        success: true,
        message: `Test email queued to ${req.user.email}`,
      });
    }

    return next(new ApiError(400, `Unknown integration provider: ${provider}`));
  } catch (error) {
    next(error);
  }
};

export const getSentryIssues = async (_req, res, next) => {
  try {
    const issues = await fetchSentryIssues();
    res.json({ success: true, issues });
  } catch (error) {
    next(error);
  }
};

export const linkSentryIssueToBug = async (req, res, next) => {
  try {
    const { bugId, issueId, permalink } = req.body;
    if (!bugId || !issueId) {
      return next(new ApiError(400, 'bugId and issueId are required'));
    }

    const bug = await Bug.findById(bugId);
    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    const latestEvent = await fetchSentryIssueLatestEvent(issueId);
    const exceptionEntry = latestEvent.entries?.find((e) => e.type === 'exception');
    const stackTrace = exceptionEntry
      ? JSON.stringify(exceptionEntry.data, null, 2).slice(0, 4000)
      : '';

    bug.sentryLink = {
      issueId,
      eventId: latestEvent.eventID || '',
      permalink: permalink || '',
      stackTrace,
    };

    await bug.save();

    await DebugHistory.create({
      bug: bug._id,
      actor: req.user._id,
      action: 'sentry_linked',
      details: `Linked Sentry issue ${issueId}`,
    });

    res.json({ success: true, sentryLink: bug.sentryLink });
  } catch (error) {
    next(error);
  }
};

export const importSentryIssueAsBug = async (req, res, next) => {
  try {
    const { issueId, title, culprit, permalink, level } = req.body;
    if (!issueId) {
      return next(new ApiError(400, 'issueId is required'));
    }

    const latestEvent = await fetchSentryIssueLatestEvent(issueId).catch(() => ({}));
    const exceptionEntry = latestEvent.entries?.find((e) => e.type === 'exception');
    const stackTrace = exceptionEntry
      ? JSON.stringify(exceptionEntry.data, null, 2).slice(0, 4000)
      : '';

    const severityMap = {
      fatal: 'critical',
      error: 'high',
      warning: 'medium',
      info: 'low',
    };

    const bug = await Bug.create({
      title: title || `Sentry Issue ${issueId}`,
      description: `Imported from Sentry${culprit ? ` (${culprit})` : ''}.`,
      severity: severityMap[level] || 'high',
      category: 'Sentry Error',
      consoleErrors: culprit ? [culprit] : [],
      sentryLink: {
        issueId,
        eventId: latestEvent.eventID || '',
        permalink: permalink || '',
        stackTrace,
      },
      reporter: req.user._id,
    });

    await DebugHistory.create({
      bug: bug._id,
      actor: req.user._id,
      action: 'sentry_linked',
      details: `Imported Sentry issue ${issueId} as new bug`,
    });

    res.status(201).json({ success: true, bug });
  } catch (error) {
    next(error);
  }
};

export const createAndLinkGitHubIssue = async (req, res, next) => {
  try {
    const { bugId } = req.body;
    const bug = await Bug.findById(bugId);
    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    const issueBody = [
      bug.description,
      '',
      `**Severity:** ${bug.severity}`,
      `**Target URL:** ${bug.targetUrl || 'N/A'}`,
      bug.aiAnalysis?.summary ? `**AI Summary:** ${bug.aiAnalysis.summary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const ghIssue = await createGitHubIssue({
      title: bug.title,
      body: issueBody,
      labels: ['bug', bug.severity],
    });

    bug.githubLink = {
      ...bug.githubLink,
      issueNumber: ghIssue.number,
      issueUrl: ghIssue.html_url,
      repo: `${env.githubOwner}/${env.githubRepo}`,
    };

    await bug.save();

    await DebugHistory.create({
      bug: bug._id,
      actor: req.user._id,
      action: 'github_linked',
      details: `Created & linked GitHub issue #${ghIssue.number}`,
    });

    res.status(201).json({ success: true, githubLink: bug.githubLink });
  } catch (error) {
    next(error);
  }
};

export const linkGitHubPullRequest = async (req, res, next) => {
  try {
    const { bugId, prNumber, prUrl } = req.body;
    if (!bugId || !prUrl) {
      return next(new ApiError(400, 'bugId and prUrl are required'));
    }

    const bug = await Bug.findById(bugId);
    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    bug.githubLink = {
      ...bug.githubLink,
      prNumber: prNumber ? Number(prNumber) : undefined,
      prUrl,
    };

    await bug.save();

    await DebugHistory.create({
      bug: bug._id,
      actor: req.user._id,
      action: 'github_linked',
      details: `Linked GitHub Pull Request ${prNumber ? `#${prNumber}` : prUrl}`,
    });

    res.json({ success: true, githubLink: bug.githubLink });
  } catch (error) {
    next(error);
  }
};

export const getGitHubPullRequests = async (_req, res, next) => {
  try {
    const pullRequests = await fetchGitHubPullRequests();
    res.json({ success: true, pullRequests });
  } catch (error) {
    next(error);
  }
};
