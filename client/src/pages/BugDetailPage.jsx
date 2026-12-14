import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Monitor, Terminal, X } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import {
  formatDate,
  resolveAssetUrl,
  severityBadgeClass,
  statusBadgeClass,
} from '../utils/formatters.js';
import AIAnalysisPanel from '../components/bugs/AIAnalysisPanel.jsx';
import CustomerAIAssistPanel from '../components/bugs/CustomerAIAssistPanel.jsx';
import ReproductionReplayPanel from '../components/bugs/ReproductionReplayPanel.jsx';
import CommentThread from '../components/bugs/CommentThread.jsx';
import DebugHistoryTimeline from '../components/bugs/DebugHistoryTimeline.jsx';
import SentryEventsPanel from '../components/integrations/SentryEventsPanel.jsx';
import GitHubLinkPanel from '../components/integrations/GitHubLinkPanel.jsx';
import RepoWorkspacePanel from '../components/integrations/RepoWorkspacePanel.jsx';

const STATUS_STAGES = ['open', 'triaged', 'in_progress', 'reproduced', 'resolved'];

export default function BugDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isCustomer = user?.role === 'reporter';
  const socket = useSocket();

  const [bug, setBug] = useState(null);
  const [history, setHistory] = useState([]);
  const [comments, setComments] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [runningRepro, setRunningRepro] = useState(false);
  const [aiError, setAiError] = useState('');
  const [reproError, setReproError] = useState('');
  const [sentryError, setSentryError] = useState('');
  const [githubError, setGithubError] = useState('');
  const [typingUser, setTypingUser] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState('');
  const typingTimerRef = useRef(null);

  useEffect(() => {
    const requests = [api.get(`/bugs/${id}`), api.get(`/comments/${id}`)];
    if (!isCustomer) {
      requests.push(api.get('/auth/users?role=developer'));
    }

    Promise.all(requests).then(([bugRes, commentRes, usersRes]) => {
      setBug(bugRes.data.bug);
      setHistory(bugRes.data.history);
      setComments(commentRes.data.comments);
      if (usersRes) {
        setDevelopers(usersRes.data.users);
      }
    });
  }, [id, isCustomer]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('bug:join', id);

    const onBugUpdated = (updated) => setBug((prev) => ({ ...prev, ...updated }));
    const onCommentCreated = (comment) =>
      setComments((prev) =>
        prev.some((c) => c._id === comment._id) ? prev : [...prev, comment]
      );
    const onHistory = (entry) =>
      setHistory((prev) =>
        prev.some((h) => h._id === entry._id) ? prev : [entry, ...prev]
      );
    const onTyping = ({ user: typingName }) => {
      setTypingUser(typingName);
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => setTypingUser(''), 2000);
    };

    socket.on('bug:updated', onBugUpdated);
    socket.on('comment:created', onCommentCreated);
    socket.on('bug:history', onHistory);
    socket.on('bug:typing', onTyping);

    return () => {
      socket.emit('bug:leave', id);
      socket.off('bug:updated', onBugUpdated);
      socket.off('comment:created', onCommentCreated);
      socket.off('bug:history', onHistory);
      socket.off('bug:typing', onTyping);
    };
  }, [socket, id]);

  const emitTyping = () => {
    if (socket && user?.name) {
      socket.emit('bug:typing', { bugId: id, user: user.name });
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAiError('');
    try {
      const res = await api.post(`/bugs/${id}/analyze`);
      setBug(res.data.bug);
    } catch (err) {
      setAiError(err.response?.data?.message || 'AI analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleReproduce = async () => {
    setRunningRepro(true);
    setReproError('');
    try {
      const res = await api.post(`/bugs/${id}/reproduce`);
      setBug(res.data.bug);
    } catch (err) {
      setReproError(err.response?.data?.message || 'Playwright reproduction failed');
    } finally {
      setRunningRepro(false);
    }
  };

  const handleFieldUpdate = async (patch) => {
    const res = await api.patch(`/bugs/${id}`, patch);
    setBug(res.data.bug);
  };

  const handleAddComment = async (body) => {
    await api.post(`/comments/${id}`, { body });
  };

  const handleCreateGitHubIssue = async () => {
    setGithubError('');
    try {
      const res = await api.post('/integrations/github/issues', { bugId: id });
      setBug((prev) => ({ ...prev, githubLink: res.data.githubLink }));
    } catch (err) {
      setGithubError(err.response?.data?.message || 'Failed to create GitHub issue');
    }
  };

  const handleLinkPullRequest = async ({ prUrl, prNumber }) => {
    setGithubError('');
    try {
      const res = await api.post('/integrations/github/link-pr', {
        bugId: id,
        prUrl,
        prNumber,
      });
      setBug((prev) => ({ ...prev, githubLink: res.data.githubLink }));
    } catch (err) {
      setGithubError(err.response?.data?.message || 'Failed to link PR');
    }
  };

  const handleLinkSentry = async (issueId) => {
    setSentryError('');
    try {
      const res = await api.post('/integrations/sentry/link', { bugId: id, issueId });
      setBug((prev) => ({ ...prev, sentryLink: res.data.sentryLink }));
    } catch (err) {
      setSentryError(err.response?.data?.message || 'Failed to link Sentry issue');
    }
  };

  const handleCustomerAssist = async (question) => {
    setAnalyzing(true);
    setAiError('');
    try {
      const res = await api.post(`/bugs/${id}/customer-assist`, { question });
      setBug(res.data.bug);
    } catch (err) {
      setAiError(err.response?.data?.message || 'AI troubleshooting failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCustomerStatusToggle = async (status) => {
    const res = await api.patch(`/bugs/${id}/customer-status`, { status });
    setBug(res.data.bug);
  };

  if (!bug) {
    return <p className="text-sm text-slate-400">Loading bug details...</p>;
  }

  const stageIndex = STATUS_STAGES.indexOf(bug.status === 'closed' ? 'resolved' : bug.status);

  return (
    <div className="space-y-6">
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl('')}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <button
            onClick={() => setLightboxUrl('')}
            className="absolute top-4 right-4 p-2 rounded-full bg-slate-900 text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Bug screenshot"
            className="max-h-[90vh] max-w-[90vw] rounded-xl border border-slate-700"
          />
        </div>
      )}

      {isCustomer && (
        <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/70 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
            Resolution Progress
          </p>
          <div className="grid grid-cols-5 gap-2">
            {STATUS_STAGES.map((stage, idx) => {
              const reached = stageIndex >= idx;
              return (
                <div key={stage} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full ${
                      reached ? 'bg-cyan-400' : 'bg-slate-800'
                    }`}
                  />
                  <div className="flex items-center gap-1 text-[11px] capitalize">
                    {reached && <CheckCircle2 className="w-3 h-3 text-cyan-400 shrink-0" />}
                    <span className={reached ? 'text-slate-100 font-medium' : 'text-slate-500'}>
                      {stage.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-xl font-bold text-white">{bug.title}</h1>
                <p className="text-xs text-slate-400">
                  Reported by {bug.reporter?.name || 'Reporter'} • {formatDate(bug.createdAt)}
                </p>
              </div>

              {isCustomer ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full border capitalize ${severityBadgeClass(
                      bug.severity
                    )}`}
                  >
                    {bug.severity}
                  </span>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full border capitalize ${statusBadgeClass(
                      bug.status
                    )}`}
                  >
                    {bug.status.replace('_', ' ')}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <select
                    value={bug.status}
                    onChange={(e) => handleFieldUpdate({ status: e.target.value })}
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="triaged">Triaged</option>
                    <option value="in_progress">In Progress</option>
                    <option value="reproduced">Reproduced</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>

                  <select
                    value={bug.severity}
                    onChange={(e) => handleFieldUpdate({ severity: e.target.value })}
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>

                  <select
                    value={bug.assignee?._id || ''}
                    onChange={(e) => handleFieldUpdate({ assigneeId: e.target.value })}
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {developers.map((dev) => (
                      <option key={dev._id} value={dev._id}>
                        {dev.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
              {bug.description}
            </p>

            {bug.targetUrl && (
              <a
                href={bug.targetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {bug.targetUrl}
              </a>
            )}

            {bug.reproductionSteps?.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <p className="text-xs font-semibold text-slate-200">Reproduction Steps</p>
                <ol className="space-y-1.5 text-xs text-slate-300">
                  {bug.reproductionSteps.map((step) => (
                    <li key={step.order} className="rounded-lg bg-slate-950/70 px-3 py-2">
                      <span className="text-slate-500 mr-2">#{step.order}</span>
                      <span className="font-medium">{step.action}</span>
                      {step.selector && (
                        <code className="ml-2 text-indigo-300">{step.selector}</code>
                      )}
                      {step.value && <span className="ml-2 text-slate-400">({step.value})</span>}
                      {step.expectedResult && (
                        <span className="ml-2 text-emerald-400">→ {step.expectedResult}</span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {bug.screenshots?.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <p className="text-xs font-semibold text-slate-200">Screenshots</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {bug.screenshots.map((shot, index) => {
                    const src = resolveAssetUrl(shot.url);
                    return (
                      <button
                        type="button"
                        key={index}
                        onClick={() => setLightboxUrl(src)}
                        className="text-left rounded-xl overflow-hidden border border-slate-800 hover:border-indigo-500 transition bg-slate-950"
                      >
                        <img
                          src={src}
                          alt={shot.caption || `Screenshot ${index + 1}`}
                          className="w-full h-28 object-cover"
                        />
                        <p className="text-[11px] text-slate-400 px-2 py-1 truncate">
                          {shot.caption || (shot.source === 'playwright' ? 'Playwright' : 'Uploaded')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {!isCustomer && (bug.consoleErrors?.length > 0 || bug.networkLogs?.length > 0) && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Terminal className="w-4 h-4 text-rose-400" />
                Captured Console & Network Logs
              </div>
              {bug.consoleErrors?.length > 0 && (
                <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-rose-300 font-mono overflow-x-auto">
                  {bug.consoleErrors.join('\n')}
                </pre>
              )}
              {bug.networkLogs?.length > 0 && (
                <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-amber-300 font-mono overflow-x-auto">
                  {JSON.stringify(bug.networkLogs, null, 2)}
                </pre>
              )}
            </div>
          )}

          {isCustomer ? (
            <>
              <CustomerAIAssistPanel
                customerAssist={bug.customerAssist}
                bugStatus={bug.status}
                onAskAi={handleCustomerAssist}
                onToggleResolved={handleCustomerStatusToggle}
                loading={analyzing}
                error={aiError}
              />
              {bug.aiAnalysis?.summary && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2">
                  <h3 className="font-semibold text-sm text-white">Engineering Summary</h3>
                  <p className="text-sm text-slate-300">{bug.aiAnalysis.summary}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <AIAnalysisPanel
                aiAnalysis={bug.aiAnalysis}
                onAnalyze={handleAnalyze}
                analyzing={analyzing}
                error={aiError}
              />

              <RepoWorkspacePanel bug={bug} onBugUpdated={setBug} />

              <ReproductionReplayPanel
                reproductionRun={bug.reproductionRun}
                onReproduce={handleReproduce}
                running={runningRepro}
                error={reproError}
              />
            </>
          )}

          <CommentThread
            comments={comments}
            onAddComment={handleAddComment}
            onTyping={emitTyping}
            typingUser={typingUser}
          />
        </div>

        <div className="space-y-5">
          {bug.browserInfo?.viewport && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Monitor className="w-4 h-4 text-cyan-400" />
                Environment
              </div>
              <div className="text-xs text-slate-400 space-y-1">
                {bug.browserInfo.os && <p>OS: {bug.browserInfo.os}</p>}
                <p>Viewport: {bug.browserInfo.viewport}</p>
                {bug.browserInfo.userAgent && (
                  <p className="break-all text-[11px] text-slate-500">
                    {bug.browserInfo.userAgent}
                  </p>
                )}
              </div>
            </div>
          )}

          {isCustomer ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-2 text-xs text-slate-400">
              <p className="font-semibold text-sm text-white">Assigned Engineer</p>
              <p>{bug.assignee ? bug.assignee.name : 'Pending triage assignment'}</p>
            </div>
          ) : (
            <>
              <GitHubLinkPanel
                githubLink={bug.githubLink}
                onCreateGitHubIssue={handleCreateGitHubIssue}
                onLinkPullRequest={handleLinkPullRequest}
                error={githubError}
              />
              <SentryEventsPanel
                sentryLink={bug.sentryLink}
                onLinkSentry={handleLinkSentry}
                error={sentryError}
              />
              <DebugHistoryTimeline history={history} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
