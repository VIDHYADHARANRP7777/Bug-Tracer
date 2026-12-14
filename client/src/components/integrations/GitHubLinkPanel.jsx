import { useEffect, useState } from 'react';
import { ExternalLink, GitPullRequest } from 'lucide-react';
import api from '../../api/axios.js';

export default function GitHubLinkPanel({
  githubLink,
  onCreateGitHubIssue,
  onLinkPullRequest,
  error,
}) {
  const [prUrl, setPrUrl] = useState('');
  const [prNumber, setPrNumber] = useState('');
  const [openPrs, setOpenPrs] = useState([]);
  const [savingPr, setSavingPr] = useState(false);

  useEffect(() => {
    if (!onLinkPullRequest || githubLink?.prUrl) return;
    api
      .get('/integrations/github/pulls')
      .then((res) => setOpenPrs(res.data.pullRequests || []))
      .catch(() => {});
  }, [onLinkPullRequest, githubLink?.prUrl]);

  const handlePrSelect = (selectedUrl) => {
    const match = openPrs.find((pr) => pr.html_url === selectedUrl);
    if (match) {
      setPrUrl(match.html_url);
      setPrNumber(String(match.number));
    }
  };

  const handlePrSubmit = async (e) => {
    e.preventDefault();
    if (!prUrl.trim() || !onLinkPullRequest) return;
    setSavingPr(true);
    try {
      await onLinkPullRequest({ prUrl: prUrl.trim(), prNumber: prNumber.trim() });
      setPrUrl('');
      setPrNumber('');
    } finally {
      setSavingPr(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-white">GitHub Issue & PR</h3>
        {!githubLink?.issueUrl && onCreateGitHubIssue && (
          <button
            onClick={onCreateGitHubIssue}
            className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-medium"
          >
            Create Issue
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-2.5 py-2 text-xs text-amber-300">
          {error}
        </div>
      )}

      <div className="space-y-1.5 text-xs">
        {githubLink?.issueUrl ? (
          <a
            href={githubLink.issueUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-indigo-400 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Issue #{githubLink.issueNumber} on GitHub
          </a>
        ) : (
          <p className="text-slate-500">No GitHub issue linked yet.</p>
        )}

        {githubLink?.prUrl && (
          <a
            href={githubLink.prUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-emerald-400 hover:underline"
          >
            <GitPullRequest className="w-3.5 h-3.5" />
            PR {githubLink.prNumber ? `#${githubLink.prNumber}` : 'Linked'}
          </a>
        )}
      </div>

      {onLinkPullRequest && !githubLink?.prUrl && (
        <form onSubmit={handlePrSubmit} className="space-y-2 pt-1">
          {openPrs.length > 0 && (
            <select
              value={prUrl}
              onChange={(e) => handlePrSelect(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs"
            >
              <option value="">Select open PR from repo...</option>
              {openPrs.slice(0, 10).map((pr) => (
                <option key={pr.id} value={pr.html_url}>
                  #{pr.number} {pr.title}
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <input
              value={prNumber}
              onChange={(e) => setPrNumber(e.target.value)}
              placeholder="PR #"
              className="w-16 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs"
            />
            <input
              type="url"
              value={prUrl}
              onChange={(e) => setPrUrl(e.target.value)}
              placeholder="https://github.com/.../pull/12"
              className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingPr}
            className="w-full text-xs py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-medium"
          >
            {savingPr ? 'Linking PR...' : 'Attach Pull Request'}
          </button>
        </form>
      )}
    </div>
  );
}
