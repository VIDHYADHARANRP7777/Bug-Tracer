import { Bug } from '../models/Bug.js';
import { DebugHistory } from '../models/DebugHistory.js';
import { ApiError } from '../utils/ApiError.js';
import { getIO } from '../config/socket.js';
import {
  commitAndOptionallyPush,
  getRepoWorkspaceState,
  pullOrCloneRepo,
  readRepoFile,
  validateGitHubRepoUrl,
  writeRepoFile,
} from '../services/repoService.js';
import { suggestCodeFixWithGemini } from '../services/geminiService.js';

const populateBug = (id) =>
  Bug.findById(id)
    .populate('reporter', 'name email role')
    .populate('assignee', 'name email role')
    .populate('aiAnalysis.relatedBugIds', 'title status severity');

const emitBugUpdate = async (bugId) => {
  const updated = await populateBug(bugId);
  const io = getIO();
  if (io && updated) {
    io.to(`bug:${bugId}`).emit('bug:updated', updated);
  }
  return updated;
};

export const updateBugRepoInfo = async (req, res, next) => {
  try {
    const { repoUrl, branch } = req.body;
    const bug = await Bug.findById(req.params.id);
    if (!bug) return next(new ApiError(404, 'Bug not found'));

    if (
      req.user.role === 'reporter' &&
      String(bug.reporter) !== String(req.user._id)
    ) {
      return next(new ApiError(403, 'You can only update your own bug reports'));
    }

    const validatedUrl = validateGitHubRepoUrl(repoUrl);
    bug.githubLink = {
      ...bug.githubLink,
      repoUrl: validatedUrl,
      branch: branch?.trim() || bug.githubLink?.branch || 'main',
    };
    await bug.save();

    const updated = await emitBugUpdate(bug._id);
    res.json({ success: true, bug: updated });
  } catch (error) {
    next(error);
  }
};

export const pullBugRepo = async (req, res, next) => {
  try {
    const bug = await Bug.findById(req.params.id);
    if (!bug) return next(new ApiError(404, 'Bug not found'));

    const repoUrl = req.body.repoUrl || bug.githubLink?.repoUrl;
    const branch = req.body.branch || bug.githubLink?.branch || '';
    if (!repoUrl) {
      return next(new ApiError(400, 'GitHub repository URL is required'));
    }

    const result = await pullOrCloneRepo({
      bugId: bug._id,
      repoUrl,
      branch,
    });

    bug.githubLink = {
      ...bug.githubLink,
      repoUrl: result.repoUrl,
      branch: result.branch,
    };
    await bug.save();

    await DebugHistory.create({
      bug: bug._id,
      actor: req.user._id,
      action: 'repo_pulled',
      details: `Pulled ${result.repoUrl} (branch: ${result.branch}, HEAD: ${result.headSha})`,
    });

    const updated = await emitBugUpdate(bug._id);
    res.json({ success: true, workspace: result, bug: updated });
  } catch (error) {
    next(error);
  }
};

export const getBugRepoFiles = async (req, res, next) => {
  try {
    const state = await getRepoWorkspaceState(req.params.id);
    res.json({ success: true, workspace: state });
  } catch (error) {
    next(error);
  }
};

export const getBugRepoFileContent = async (req, res, next) => {
  try {
    const filePath = req.query.filePath;
    const file = await readRepoFile(req.params.id, filePath);
    res.json({ success: true, ...file });
  } catch (error) {
    next(error);
  }
};

export const saveBugRepoFileContent = async (req, res, next) => {
  try {
    const { filePath, content } = req.body;
    const result = await writeRepoFile(req.params.id, filePath, content);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const aiSuggestRepoFileFix = async (req, res, next) => {
  try {
    const { filePath, content } = req.body;
    const bug = await Bug.findById(req.params.id);
    if (!bug) return next(new ApiError(404, 'Bug not found'));

    let fileContent = content;
    if (fileContent === undefined) {
      const readRes = await readRepoFile(bug._id, filePath);
      fileContent = readRes.content;
    }

    const suggestion = await suggestCodeFixWithGemini({
      bug,
      filePath,
      fileContent,
    });

    res.json({ success: true, suggestion });
  } catch (error) {
    next(error);
  }
};

export const commitBugRepoChanges = async (req, res, next) => {
  try {
    const { commitMessage, branchName, pushToRemote } = req.body;
    const bug = await Bug.findById(req.params.id);
    if (!bug) return next(new ApiError(404, 'Bug not found'));

    const result = await commitAndOptionallyPush({
      bugId: bug._id,
      commitMessage,
      branchName,
      pushToRemote: Boolean(pushToRemote),
      authorName: req.user.name,
      authorEmail: req.user.email,
    });

    bug.githubLink = {
      ...bug.githubLink,
      branch: result.branch,
      lastCommitSha: result.sha,
      lastCommitMessage: result.commitMessage,
      lastPushedAt: result.pushed ? new Date() : bug.githubLink?.lastPushedAt,
    };
    await bug.save();

    await DebugHistory.create({
      bug: bug._id,
      actor: req.user._id,
      action: 'repo_committed',
      details: `${result.pushed ? 'Committed & pushed' : 'Committed'} ${result.sha} on ${result.branch}: ${result.commitMessage}`,
    });

    const updated = await emitBugUpdate(bug._id);
    res.json({ success: true, commit: result, bug: updated });
  } catch (error) {
    next(error);
  }
};
