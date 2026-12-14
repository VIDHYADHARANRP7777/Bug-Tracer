import { Bug } from '../models/Bug.js';
import { DebugHistory } from '../models/DebugHistory.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { getIO } from '../config/socket.js';
import {
  analyzeBugWithGemini,
  customerQuickAssistWithGemini,
} from '../services/geminiService.js';
import { runPlaywrightReproduction } from '../services/playwrightService.js';
import { uploadBufferToCloudinary } from '../services/cloudinaryService.js';
import { sendBugNotificationEmail } from '../services/emailService.js';
import { validateGitHubRepoUrl } from '../services/repoService.js';

const parseJsonField = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const populateBugQuery = (query) =>
  query
    .populate('reporter', 'name email role')
    .populate('assignee', 'name email role')
    .populate('aiAnalysis.relatedBugIds', 'title status severity');

const recordHistory = async ({ bugId, actorId, action, details, metadata = {} }) => {
  const entry = await DebugHistory.create({
    bug: bugId,
    actor: actorId,
    action,
    details,
    metadata,
  });

  const populatedEntry = await entry.populate('actor', 'name email role');
  const io = getIO();
  if (io) {
    io.to(`bug:${bugId}`).emit('bug:history', populatedEntry);
  }
  return populatedEntry;
};

const runAutoGeminiAnalysis = async (bugId, actorId) => {
  if (!env.geminiApiKey || env.geminiApiKey.startsWith('your_')) return;

  try {
    const bug = await Bug.findById(bugId);
    if (!bug) return;

    const candidateBugs = await Bug.find({ _id: { $ne: bug._id } })
      .select('title category severity description aiAnalysis.summary')
      .limit(20)
      .sort({ createdAt: -1 });

    const analysis = await analyzeBugWithGemini(bug, candidateBugs);
    bug.aiAnalysis = {
      ...analysis,
      analyzedAt: new Date(),
    };
    if (analysis.classifiedCategory) {
      bug.category = analysis.classifiedCategory;
    }
    await bug.save();

    await recordHistory({
      bugId: bug._id,
      actorId,
      action: 'ai_analyzed',
      details: `Gemini auto-triaged bug as ${analysis.classifiedCategory} (${analysis.suggestedSeverity})`,
    });

    const updated = await populateBugQuery(Bug.findById(bug._id));
    const io = getIO();
    if (io) {
      io.to(`bug:${bug._id}`).emit('bug:updated', updated);
    }
  } catch {
    // Non-blocking: manual "Run AI Analysis" remains available if auto-analysis fails
  }
};

export const preSubmitCustomerAssist = async (req, res, next) => {
  try {
    const { title, description, targetUrl, consoleErrors, question } = req.body;
    if (!title && !description && !question) {
      return next(
        new ApiError(400, 'Please enter a title, description, or question for AI troubleshooting')
      );
    }

    const assist = await customerQuickAssistWithGemini({
      title,
      description,
      targetUrl,
      consoleErrors: parseJsonField(consoleErrors, []),
      question,
    });

    res.json({ success: true, assist });
  } catch (error) {
    next(error);
  }
};

export const runCustomerAssistOnBug = async (req, res, next) => {
  try {
    const bug = await Bug.findById(req.params.id);
    if (!bug) return next(new ApiError(404, 'Bug not found'));

    if (
      req.user.role === 'reporter' &&
      String(bug.reporter) !== String(req.user._id)
    ) {
      return next(new ApiError(403, 'You can only use AI troubleshooting on your own bugs'));
    }

    const { question } = req.body;
    const assist = await customerQuickAssistWithGemini({
      title: bug.title,
      description: bug.description,
      targetUrl: bug.targetUrl,
      consoleErrors: bug.consoleErrors,
      question,
    });

    bug.customerAssist = {
      ...assist,
      lastQuestion: question || '',
      assistedAt: new Date(),
    };
    await bug.save();

    const updated = await populateBugQuery(Bug.findById(bug._id));
    res.json({ success: true, assist: updated.customerAssist, bug: updated });
  } catch (error) {
    next(error);
  }
};

export const customerUpdateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['resolved', 'open'].includes(status)) {
      return next(new ApiError(400, 'Customers may only mark an issue resolved or reopen it'));
    }

    const bug = await Bug.findById(req.params.id);
    if (!bug) return next(new ApiError(404, 'Bug not found'));

    if (String(bug.reporter) !== String(req.user._id) && req.user.role === 'reporter') {
      return next(new ApiError(403, 'You can only update your own bug reports'));
    }

    const prevStatus = bug.status;
    bug.status = status;
    bug.resolvedAt = status === 'resolved' ? new Date() : null;
    await bug.save();

    await recordHistory({
      bugId: bug._id,
      actorId: req.user._id,
      action: status === 'resolved' ? 'customer_resolved' : 'status_changed',
      details:
        status === 'resolved'
          ? `Customer ${req.user.name} marked this issue as resolved`
          : `Customer ${req.user.name} reopened this issue (from ${prevStatus})`,
    });

    const updated = await populateBugQuery(Bug.findById(bug._id));
    const io = getIO();
    if (io) {
      io.to(`bug:${bug._id}`).emit('bug:updated', updated);
    }

    res.json({ success: true, bug: updated });
  } catch (error) {
    next(error);
  }
};

export const createBug = async (req, res, next) => {
  try {
    const {
      title,
      description,
      targetUrl,
      severity,
      status,
      category,
      reproductionSteps,
      browserInfo,
      consoleErrors,
      networkLogs,
      repoUrl,
      branch,
      customerAssist,
    } = req.body;

    if (!title || !description) {
      return next(new ApiError(400, 'Title and description are required'));
    }

    let cleanRepoUrl = '';
    if (repoUrl && String(repoUrl).trim()) {
      cleanRepoUrl = validateGitHubRepoUrl(repoUrl);
    }

    const screenshots = [];
    if (Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        const uploaded = await uploadBufferToCloudinary(
          file.buffer,
          'bug-repro-screenshots',
          file.originalname
        );
        screenshots.push({
          url: uploaded.url,
          publicId: uploaded.publicId,
          source: 'upload',
        });
      }
    }

    const parsedSteps = parseJsonField(reproductionSteps, []);
    const parsedBrowserInfo = parseJsonField(browserInfo, {});
    const parsedConsoleErrors = parseJsonField(consoleErrors, []);
    const parsedNetworkLogs = parseJsonField(networkLogs, []);
    const parsedCustomerAssist = parseJsonField(customerAssist, null);

    const initialStatus = status === 'resolved' ? 'resolved' : 'open';

    const bug = await Bug.create({
      title,
      description,
      targetUrl,
      severity,
      status: initialStatus,
      resolvedAt: initialStatus === 'resolved' ? new Date() : null,
      category,
      reproductionSteps: parsedSteps,
      browserInfo: parsedBrowserInfo,
      consoleErrors: parsedConsoleErrors,
      networkLogs: parsedNetworkLogs,
      screenshots,
      githubLink: cleanRepoUrl
        ? { repoUrl: cleanRepoUrl, branch: branch?.trim() || 'main' }
        : undefined,
      customerAssist: parsedCustomerAssist
        ? { ...parsedCustomerAssist, assistedAt: new Date() }
        : undefined,
      reporter: req.user._id,
    });

    await recordHistory({
      bugId: bug._id,
      actorId: req.user._id,
      action: initialStatus === 'resolved' ? 'customer_resolved' : 'created',
      details:
        initialStatus === 'resolved'
          ? `Self-resolved with AI assistance by ${req.user.name}`
          : `Bug reported by ${req.user.name}`,
    });

    if (bug.severity === 'critical' && initialStatus !== 'resolved') {
      User.find({ role: { $in: ['developer', 'admin'] } })
        .select('email name')
        .then((devs) =>
          Promise.all(
            devs.map((dev) =>
              sendBugNotificationEmail({
                to: dev.email,
                subject: `[Critical Bug] ${bug.title}`,
                html: `<p>Hi ${dev.name},</p><p>A critical bug was reported by ${req.user.name}: <strong>${bug.title}</strong></p>`,
              }).catch(() => {})
            )
          )
        )
        .catch(() => {});
    }

    if (req.body.autoAnalyze !== 'false' && initialStatus !== 'resolved') {
      runAutoGeminiAnalysis(bug._id, req.user._id);
    }

    const populated = await populateBugQuery(Bug.findById(bug._id));
    res.status(201).json({ success: true, bug: populated });
  } catch (error) {
    next(error);
  }
};

export const listBugs = async (req, res, next) => {
  try {
    const { status, severity, category, assignedToMe, search } = req.query;
    const filter = {};

    if (req.user.role === 'reporter') {
      filter.reporter = req.user._id;
    } else if (assignedToMe === 'true') {
      filter.assignee = req.user._id;
    }

    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const bugs = await Bug.find(filter)
      .populate('reporter', 'name email role')
      .populate('assignee', 'name email role')
      .sort({ createdAt: -1 });

    res.json({ success: true, bugs });
  } catch (error) {
    next(error);
  }
};

export const getBugById = async (req, res, next) => {
  try {
    const bug = await populateBugQuery(Bug.findById(req.params.id));

    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    if (
      req.user.role === 'reporter' &&
      String(bug.reporter?._id || bug.reporter) !== String(req.user._id)
    ) {
      return next(new ApiError(403, 'You can only view your own bug reports'));
    }

    const history = await DebugHistory.find({ bug: bug._id })
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 });

    res.json({ success: true, bug, history });
  } catch (error) {
    next(error);
  }
};

export const updateBugStatusOrAssignee = async (req, res, next) => {
  try {
    const { status, severity, assigneeId } = req.body;
    const bug = await Bug.findById(req.params.id).populate('reporter', 'name email');
    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    if (status && status !== bug.status) {
      const prevStatus = bug.status;
      bug.status = status;
      if (status === 'resolved' || status === 'closed') {
        bug.resolvedAt = new Date();
      } else {
        bug.resolvedAt = null;
      }
      await recordHistory({
        bugId: bug._id,
        actorId: req.user._id,
        action: 'status_changed',
        details: `Status changed from ${prevStatus} to ${status}`,
        metadata: { from: prevStatus, to: status },
      });

      if (bug.reporter?.email && String(bug.reporter._id) !== String(req.user._id)) {
        sendBugNotificationEmail({
          to: bug.reporter.email,
          subject: `[Bug Status Updated] ${bug.title}`,
          html: `<p>Hi ${bug.reporter.name},</p><p>Your bug report <strong>${bug.title}</strong> moved from <em>${prevStatus}</em> to <strong>${status}</strong>.</p>`,
        }).catch(() => {});
      }
    }

    if (severity) {
      bug.severity = severity;
    }

    if (assigneeId !== undefined) {
      bug.assignee = assigneeId || null;
      if (assigneeId) {
        const assignee = await User.findById(assigneeId);
        if (assignee) {
          await recordHistory({
            bugId: bug._id,
            actorId: req.user._id,
            action: 'assigned',
            details: `Assigned to ${assignee.name}`,
          });

          sendBugNotificationEmail({
            to: assignee.email,
            subject: `[Bug Assigned] ${bug.title}`,
            html: `<p>Hi ${assignee.name},</p><p>You have been assigned to bug <strong>${bug.title}</strong> (Severity: ${bug.severity}).</p>`,
          }).catch(() => {});
        }
      }
    }

    await bug.save();
    const updated = await populateBugQuery(Bug.findById(bug._id));

    const io = getIO();
    if (io) {
      io.to(`bug:${bug._id}`).emit('bug:updated', updated);
    }

    res.json({ success: true, bug: updated });
  } catch (error) {
    next(error);
  }
};

export const analyzeBug = async (req, res, next) => {
  try {
    const bug = await Bug.findById(req.params.id);
    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    const candidateBugs = await Bug.find({ _id: { $ne: bug._id } })
      .select('title category severity description aiAnalysis.summary')
      .limit(20)
      .sort({ createdAt: -1 });

    const analysis = await analyzeBugWithGemini(bug, candidateBugs);
    bug.aiAnalysis = {
      ...analysis,
      analyzedAt: new Date(),
    };
    if (analysis.classifiedCategory) {
      bug.category = analysis.classifiedCategory;
    }

    await bug.save();

    await recordHistory({
      bugId: bug._id,
      actorId: req.user._id,
      action: 'ai_analyzed',
      details: `Gemini classified bug as ${analysis.classifiedCategory} (${analysis.suggestedSeverity})`,
    });

    const updated = await populateBugQuery(Bug.findById(bug._id));
    const io = getIO();
    if (io) {
      io.to(`bug:${bug._id}`).emit('bug:updated', updated);
    }

    res.json({ success: true, aiAnalysis: updated.aiAnalysis, bug: updated });
  } catch (error) {
    next(error);
  }
};

export const reproduceBug = async (req, res, next) => {
  try {
    const bug = await Bug.findById(req.params.id);
    if (!bug) {
      return next(new ApiError(404, 'Bug not found'));
    }

    const result = await runPlaywrightReproduction({
      targetUrl: bug.targetUrl,
      steps: bug.reproductionSteps,
    });

    bug.reproductionRun = {
      status: result.status,
      logs: [
        ...result.logs,
        ...result.consoleErrors.map((e) => `[Console Error] ${e}`),
        ...result.failedRequests.map((r) => `[Network Failure] ${r}`),
      ],
      lastRunAt: new Date(),
    };

    if (result.screenshot) {
      bug.screenshots.push({
        url: result.screenshot.url,
        publicId: result.screenshot.publicId,
        caption: 'Automated Playwright reproduction capture',
        source: 'playwright',
      });
    }

    if (result.status === 'reproduced' && bug.status === 'open') {
      bug.status = 'reproduced';
    }

    await bug.save();

    await recordHistory({
      bugId: bug._id,
      actorId: req.user._id,
      action: 'reproduction_run',
      details: `Playwright run finished with status: ${result.status}`,
    });

    const updated = await populateBugQuery(Bug.findById(bug._id));
    const io = getIO();
    if (io) {
      io.to(`bug:${bug._id}`).emit('bug:updated', updated);
    }

    res.json({ success: true, reproductionRun: updated.reproductionRun, bug: updated });
  } catch (error) {
    next(error);
  }
};
