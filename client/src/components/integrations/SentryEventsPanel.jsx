import { useEffect, useState } from 'react';
import api from '../../api/axios.js';

export default function SentryEventsPanel({ sentryLink, onLinkSentry, error }) {
  const [issueId, setIssueId] = useState('');
  const [recentIssues, setRecentIssues] = useState([]);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    if (!onLinkSentry) return;
    api
      .get('/integrations/sentry/issues')
      .then((res) => setRecentIssues(res.data.issues || []))
      .catch(() => {});
  }, [onLinkSentry]);

  const handleLink = async (e) => {
    e.preventDefault();
    if (!issueId.trim() || !onLinkSentry) return;
    setLinking(true);
    try {
      await onLinkSentry(issueId.trim());
      setIssueId('');
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
      <h3 className="font-semibold text-sm text-white">Sentry Error Event</h3>

      {error && (
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-2.5 py-2 text-xs text-amber-300">
          {error}
        </div>
      )}

      {sentryLink?.issueId ? (
        <div className="text-xs space-y-1.5 text-slate-300">
          <p>
            Issue ID: <span className="font-mono text-indigo-300">{sentryLink.issueId}</span>
          </p>
          {sentryLink.stackTrace && (
            <pre className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 overflow-x-auto max-h-40 text-[11px] text-rose-300">
              {sentryLink.stackTrace}
            </pre>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-500">No Sentry issue linked yet.</p>
      )}

      {onLinkSentry && (
        <form onSubmit={handleLink} className="space-y-2 pt-1">
          {recentIssues.length > 0 && (
            <select
              value={issueId}
              onChange={(e) => setIssueId(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs"
            >
              <option value="">Select recent Sentry issue...</option>
              {recentIssues.slice(0, 10).map((issue) => (
                <option key={issue.id} value={issue.id}>
                  {issue.title} ({issue.id})
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <input
              value={issueId}
              onChange={(e) => setIssueId(e.target.value)}
              placeholder="Or enter Sentry Issue ID"
              className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={linking}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-medium"
            >
              {linking ? '...' : 'Link'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
