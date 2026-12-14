import { useEffect, useState } from 'react';
import {
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequestDraft,
  Save,
  Sparkles,
} from 'lucide-react';
import api from '../../api/axios.js';

export default function RepoWorkspacePanel({ bug, onBugUpdated }) {
  const [repoUrl, setRepoUrl] = useState(bug.githubLink?.repoUrl || '');
  const [branch, setBranch] = useState(bug.githubLink?.branch || 'main');
  const [workspace, setWorkspace] = useState(null);
  const [selectedFile, setSelectedFile] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [commitBranch, setCommitBranch] = useState('');
  const [pushToRemote, setPushToRemote] = useState(false);

  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setRepoUrl(bug.githubLink?.repoUrl || '');
    setBranch(bug.githubLink?.branch || 'main');
  }, [bug.githubLink?.repoUrl, bug.githubLink?.branch]);

  useEffect(() => {
    api
      .get(`/bugs/${bug._id}/repo/files`)
      .then((res) => {
        if (res.data.workspace?.cloned) {
          setWorkspace(res.data.workspace);
        }
      })
      .catch(() => {});
  }, [bug._id]);

  const handlePull = async (e) => {
    e.preventDefault();
    if (!repoUrl.trim()) {
      setError('Enter a GitHub repository URL first');
      return;
    }
    setBusy('pull');
    setError('');
    setNotice('');
    try {
      const res = await api.post(`/bugs/${bug._id}/repo/pull`, {
        repoUrl: repoUrl.trim(),
        branch: branch.trim(),
      });
      setWorkspace(res.data.workspace);
      onBugUpdated(res.data.bug);
      setNotice(`Pulled ${res.data.workspace.branch} (${res.data.workspace.headSha})`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to pull repository');
    } finally {
      setBusy('');
    }
  };

  const handleOpenFile = async (filePath) => {
    setBusy('open');
    setError('');
    try {
      const res = await api.get(`/bugs/${bug._id}/repo/file`, {
        params: { filePath },
      });
      setSelectedFile(filePath);
      setFileContent(res.data.content);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to read file');
    } finally {
      setBusy('');
    }
  };

  const handleSaveFile = async () => {
    if (!selectedFile) return;
    setBusy('save');
    setError('');
    setNotice('');
    try {
      const res = await api.put(`/bugs/${bug._id}/repo/file`, {
        filePath: selectedFile,
        content: fileContent,
      });
      setWorkspace((prev) => ({
        ...prev,
        status: res.data.status,
        diff: res.data.diff,
      }));
      setNotice(`Saved ${selectedFile}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save file');
    } finally {
      setBusy('');
    }
  };

  const handleAiFix = async () => {
    if (!selectedFile) return;
    setBusy('ai');
    setError('');
    setNotice('');
    try {
      const res = await api.post(`/bugs/${bug._id}/repo/ai-suggest-fix`, {
        filePath: selectedFile,
        content: fileContent,
      });
      const { explanation, commitMessage: suggestedMsg, fixedContent } =
        res.data.suggestion;
      if (fixedContent) setFileContent(fixedContent);
      if (suggestedMsg && !commitMessage) setCommitMessage(suggestedMsg);
      setNotice(explanation || 'AI fix applied to editor — review & save before committing.');
    } catch (err) {
      setError(err.response?.data?.message || 'AI fix suggestion failed');
    } finally {
      setBusy('');
    }
  };

  const handleCommit = async (e) => {
    e.preventDefault();
    if (!commitMessage.trim()) return;
    setBusy('commit');
    setError('');
    setNotice('');
    try {
      const res = await api.post(`/bugs/${bug._id}/repo/commit`, {
        commitMessage: commitMessage.trim(),
        branchName: commitBranch.trim() || undefined,
        pushToRemote,
      });
      onBugUpdated(res.data.bug);
      setCommitMessage('');
      setWorkspace((prev) => ({ ...prev, status: '', diff: '' }));
      setNotice(
        `${res.data.commit.pushed ? 'Committed & pushed' : 'Committed'} ${res.data.commit.sha} on ${res.data.commit.branch}`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Commit failed');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/70 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitPullRequestDraft className="w-4 h-4 text-indigo-400" />
          <h3 className="font-semibold text-sm text-white">
            Repository Workspace (Pull, Modify & Commit)
          </h3>
        </div>
        {bug.githubLink?.lastCommitSha && (
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Last commit: {bug.githubLink.lastCommitSha}
          </span>
        )}
      </div>

      <form onSubmit={handlePull} className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <input
          type="url"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          placeholder="https://github.com/owner/repository"
          className="md:col-span-7 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
        />
        <input
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          placeholder="Branch (main)"
          className="md:col-span-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={busy === 'pull'}
          className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white"
        >
          <GitBranch className="w-3.5 h-3.5" />
          {busy === 'pull' ? 'Pulling...' : workspace?.files?.length ? 'Pull Latest' : 'Clone / Pull'}
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {workspace?.files?.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
          <div className="md:col-span-4 rounded-xl bg-slate-950 border border-slate-800 p-2.5 max-h-72 overflow-y-auto space-y-1">
            <p className="text-[11px] font-semibold text-slate-400 px-1.5 pb-1">
              Files ({workspace.branch})
            </p>
            {workspace.files.map((filePath) => (
              <button
                key={filePath}
                type="button"
                onClick={() => handleOpenFile(filePath)}
                className={`w-full text-left flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs truncate transition ${
                  selectedFile === filePath
                    ? 'bg-indigo-600/25 text-indigo-300'
                    : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                <span className="truncate">{filePath}</span>
              </button>
            ))}
          </div>

          <div className="md:col-span-8 space-y-2.5">
            {selectedFile ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-indigo-300 truncate">
                    {selectedFile}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAiFix}
                      disabled={Boolean(busy)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 hover:bg-indigo-600/30 text-xs font-medium"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {busy === 'ai' ? 'Generating...' : 'AI Suggest Fix'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveFile}
                      disabled={Boolean(busy)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {busy === 'save' ? 'Saving...' : 'Save File'}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={11}
                  value={fileContent}
                  onChange={(e) => setFileContent(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </>
            ) : (
              <div className="h-64 rounded-xl bg-slate-950/60 border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-500">
                Select a file on the left to inspect, AI-patch, and modify it.
              </div>
            )}
          </div>
        </div>
      )}

      {workspace?.files?.length > 0 && (
        <form
          onSubmit={handleCommit}
          className="pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
        >
          <input
            required
            value={commitMessage}
            onChange={(e) => setCommitMessage(e.target.value)}
            placeholder="Commit message (e.g., fix: handle empty coupon input)"
            className="md:col-span-5 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          />
          <input
            value={commitBranch}
            onChange={(e) => setCommitBranch(e.target.value)}
            placeholder="New branch (optional)"
            className="md:col-span-3 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          />
          <label className="md:col-span-2 flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pushToRemote}
              onChange={(e) => setPushToRemote(e.target.checked)}
              className="rounded border-slate-600 bg-slate-950"
            />
            Push
          </label>
          <button
            type="submit"
            disabled={busy === 'commit'}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
          >
            <GitCommitHorizontal className="w-3.5 h-3.5" />
            {busy === 'commit' ? 'Committing...' : 'Commit'}
          </button>
        </form>
      )}
    </div>
  );
}
