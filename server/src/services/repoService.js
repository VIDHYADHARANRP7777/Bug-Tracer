import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACES_ROOT = path.resolve(__dirname, '../../workspaces');

const GITHUB_URL_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\.git)?\/?$/;
const SAFE_BRANCH_RE = /^[A-Za-z0-9._/-]+$/;
const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', '.next', 'coverage']);

export const validateGitHubRepoUrl = (repoUrl) => {
  const cleaned = String(repoUrl || '').trim();
  if (!GITHUB_URL_RE.test(cleaned)) {
    throw new ApiError(
      400,
      'Please provide a valid HTTPS GitHub repository URL (e.g., https://github.com/owner/repo)'
    );
  }
  return cleaned.replace(/\/$/, '');
};

const getWorkspacePath = (bugId) => {
  const safeId = String(bugId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new ApiError(400, 'Invalid bug ID');
  const resolved = path.resolve(WORKSPACES_ROOT, safeId);
  if (!resolved.startsWith(WORKSPACES_ROOT + path.sep)) {
    throw new ApiError(400, 'Invalid workspace path');
  }
  return resolved;
};

const resolveRepoFilePath = (workspacePath, relativePath) => {
  const cleanRel = String(relativePath || '').replace(/^\/+/, '');
  if (!cleanRel) throw new ApiError(400, 'File path is required');
  const resolved = path.resolve(workspacePath, cleanRel);
  if (!resolved.startsWith(workspacePath + path.sep)) {
    throw new ApiError(400, 'Invalid file path outside repository workspace');
  }
  if (resolved.includes(`${path.sep}.git${path.sep}`)) {
    throw new ApiError(403, 'Access to .git directory is restricted');
  }
  return resolved;
};

const getGitAuthArgs = () => {
  if (!env.githubToken || env.githubToken.startsWith('your_')) {
    return [];
  }
  const basic = Buffer.from(`x-access-token:${env.githubToken}`).toString('base64');
  return ['-c', `http.extraheader=AUTHORIZATION: basic ${basic}`];
};

const runGit = async (args, cwd) => {
  try {
    const { stdout, stderr } = await execFileAsync('git', args, {
      cwd,
      timeout: 60000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return { stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (error) {
    const rawMsg = error.stderr || error.message || 'Git command failed';
    // Never leak auth headers if any
    const sanitized = rawMsg.replace(/AUTHORIZATION: basic [^\s"]+/gi, 'AUTHORIZATION: ***');
    throw new ApiError(400, `Git error: ${sanitized}`);
  }
};

const walkFiles = async (dir, rootDir, results = []) => {
  if (results.length >= 300) return results;
  const entries = await fs.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (results.length >= 300) break;
    if (IGNORED_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkFiles(fullPath, rootDir, results);
    } else if (entry.isFile()) {
      results.push(path.relative(rootDir, fullPath).replace(/\\/g, '/'));
    }
  }
  return results;
};

export const pullOrCloneRepo = async ({ bugId, repoUrl, branch }) => {
  const validUrl = validateGitHubRepoUrl(repoUrl);
  const workspacePath = getWorkspacePath(bugId);
  await fs.mkdir(WORKSPACES_ROOT, { recursive: true });

  const cleanBranch = branch ? String(branch).trim() : '';
  if (cleanBranch && !SAFE_BRANCH_RE.test(cleanBranch)) {
    throw new ApiError(400, 'Invalid branch name');
  }

  let hasGit = false;
  try {
    await fs.access(path.join(workspacePath, '.git'));
    hasGit = true;
  } catch {
    hasGit = false;
  }

  const authArgs = getGitAuthArgs();

  if (!hasGit) {
    await fs.rm(workspacePath, { recursive: true, force: true });
    const cloneArgs = [...authArgs, 'clone', '--depth', '1'];
    if (cleanBranch) {
      cloneArgs.push('--branch', cleanBranch);
    }
    cloneArgs.push(validUrl, workspacePath);
    await runGit(cloneArgs, WORKSPACES_ROOT);
  } else {
    await runGit(['remote', 'set-url', 'origin', validUrl], workspacePath);
    if (cleanBranch) {
      await runGit([...authArgs, 'fetch', 'origin', cleanBranch], workspacePath);
      await runGit(['checkout', '-B', cleanBranch, `origin/${cleanBranch}`], workspacePath);
    } else {
      await runGit([...authArgs, 'pull', '--ff-only'], workspacePath);
    }
  }

  const [{ stdout: currentBranch }, { stdout: headSha }, { stdout: statusOut }, files] =
    await Promise.all([
      runGit(['rev-parse', '--abbrev-ref', 'HEAD'], workspacePath),
      runGit(['rev-parse', '--short', 'HEAD'], workspacePath),
      runGit(['status', '--short'], workspacePath),
      walkFiles(workspacePath, workspacePath),
    ]);

  return {
    repoUrl: validUrl,
    branch: currentBranch,
    headSha,
    status: statusOut,
    files,
  };
};

export const getRepoWorkspaceState = async (bugId) => {
  const workspacePath = getWorkspacePath(bugId);
  try {
    await fs.access(path.join(workspacePath, '.git'));
  } catch {
    return { cloned: false, files: [], branch: '', status: '' };
  }

  const [{ stdout: currentBranch }, { stdout: statusOut }, { stdout: diffOut }, files] =
    await Promise.all([
      runGit(['rev-parse', '--abbrev-ref', 'HEAD'], workspacePath),
      runGit(['status', '--short'], workspacePath),
      runGit(['diff'], workspacePath),
      walkFiles(workspacePath, workspacePath),
    ]);

  return {
    cloned: true,
    branch: currentBranch,
    status: statusOut,
    diff: diffOut.slice(0, 12000),
    files,
  };
};

export const readRepoFile = async (bugId, relativePath) => {
  const workspacePath = getWorkspacePath(bugId);
  const fullPath = resolveRepoFilePath(workspacePath, relativePath);
  const stat = await fs.stat(fullPath).catch(() => null);
  if (!stat || !stat.isFile()) {
    throw new ApiError(404, 'File not found in repository workspace');
  }
  if (stat.size > 300 * 1024) {
    throw new ApiError(400, 'File is larger than 300KB limit for in-browser editing');
  }

  const content = await fs.readFile(fullPath, 'utf8');
  return { filePath: relativePath, content };
};

export const writeRepoFile = async (bugId, relativePath, content) => {
  if (typeof content !== 'string') {
    throw new ApiError(400, 'File content must be a string');
  }
  const workspacePath = getWorkspacePath(bugId);
  const fullPath = resolveRepoFilePath(workspacePath, relativePath);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, 'utf8');

  const [{ stdout: statusOut }, { stdout: diffOut }] = await Promise.all([
    runGit(['status', '--short'], workspacePath),
    runGit(['diff'], workspacePath),
  ]);

  return {
    filePath: relativePath,
    status: statusOut,
    diff: diffOut.slice(0, 12000),
  };
};

export const commitAndOptionallyPush = async ({
  bugId,
  commitMessage,
  branchName,
  pushToRemote = false,
  authorName = 'BugTrace Developer',
  authorEmail = 'dev@bugtrace.local',
}) => {
  if (!commitMessage || !commitMessage.trim()) {
    throw new ApiError(400, 'Commit message is required');
  }

  const workspacePath = getWorkspacePath(bugId);
  try {
    await fs.access(path.join(workspacePath, '.git'));
  } catch {
    throw new ApiError(400, 'Repository has not been pulled yet');
  }

  if (branchName && branchName.trim()) {
    const cleanBranch = branchName.trim();
    if (!SAFE_BRANCH_RE.test(cleanBranch)) {
      throw new ApiError(400, 'Invalid branch name');
    }
    await runGit(['checkout', '-B', cleanBranch], workspacePath);
  }

  await runGit(['config', 'user.name', authorName], workspacePath);
  await runGit(['config', 'user.email', authorEmail], workspacePath);
  await runGit(['add', '-A'], workspacePath);

  const { stdout: porcelain } = await runGit(['status', '--porcelain'], workspacePath);
  if (!porcelain) {
    throw new ApiError(400, 'No modified files to commit');
  }

  await runGit(['commit', '-m', commitMessage.trim()], workspacePath);

  const [{ stdout: sha }, { stdout: activeBranch }] = await Promise.all([
    runGit(['rev-parse', '--short', 'HEAD'], workspacePath),
    runGit(['rev-parse', '--abbrev-ref', 'HEAD'], workspacePath),
  ]);

  let pushed = false;
  if (pushToRemote) {
    if (!env.githubToken || env.githubToken.startsWith('your_')) {
      throw new ApiError(
        400,
        'Commit created locally, but GITHUB_TOKEN is required to push to remote GitHub'
      );
    }
    const authArgs = getGitAuthArgs();
    await runGit([...authArgs, 'push', '-u', 'origin', activeBranch], workspacePath);
    pushed = true;
  }

  return {
    sha,
    branch: activeBranch,
    commitMessage: commitMessage.trim(),
    pushed,
  };
};
