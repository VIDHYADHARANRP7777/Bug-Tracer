import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, FlaskConical, Save, XCircle } from 'lucide-react';
import api from '../api/axios.js';

const PROVIDERS = [
  {
    key: 'gemini',
    label: 'Google Gemini API',
    description: 'Auto-triage, severity classification, root-cause & duplicate detection',
    fields: [
      { name: 'geminiApiKey', label: 'GEMINI_API_KEY', type: 'password', placeholder: 'AIza...' },
      { name: 'geminiModel', label: 'GEMINI_MODEL', type: 'text', placeholder: 'gemini-3.5-flash-lite' },
    ],
  },
  {
    key: 'sentry',
    label: 'Sentry Error Monitoring',
    description: 'Pull live error events, stack traces & import Sentry issues as bugs',
    fields: [
      { name: 'sentryAuthToken', label: 'SENTRY_AUTH_TOKEN', type: 'password', placeholder: 'sntrys_...' },
      { name: 'sentryOrg', label: 'SENTRY_ORG', type: 'text', placeholder: 'my-org' },
      { name: 'sentryProject', label: 'SENTRY_PROJECT', type: 'text', placeholder: 'my-project' },
    ],
  },
  {
    key: 'github',
    label: 'GitHub REST API',
    description: 'Create repository issues and link Pull Requests directly to bugs',
    fields: [
      { name: 'githubToken', label: 'GITHUB_TOKEN', type: 'password', placeholder: 'ghp_...' },
      { name: 'githubOwner', label: 'GITHUB_OWNER', type: 'text', placeholder: 'octocat' },
      { name: 'githubRepo', label: 'GITHUB_REPO', type: 'text', placeholder: 'hello-world' },
    ],
  },
  {
    key: 'cloudinary',
    label: 'Cloudinary Storage',
    description: 'Cloud screenshot & Playwright capture hosting (local fallback active)',
    fields: [
      { name: 'cloudinaryCloudName', label: 'CLOUDINARY_CLOUD_NAME', type: 'text', placeholder: 'cloud_name' },
      { name: 'cloudinaryApiKey', label: 'CLOUDINARY_API_KEY', type: 'password', placeholder: '123456789' },
      { name: 'cloudinaryApiSecret', label: 'CLOUDINARY_API_SECRET', type: 'password', placeholder: 'secret' },
    ],
  },
  {
    key: 'resend',
    label: 'Resend Email API',
    description: 'Send email alerts on critical bugs, assignments, status changes & comments',
    fields: [
      { name: 'resendApiKey', label: 'RESEND_API_KEY', type: 'password', placeholder: 're_...' },
      { name: 'emailFrom', label: 'EMAIL_FROM', type: 'text', placeholder: 'onboarding@resend.dev' },
    ],
  },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const [statusMap, setStatusMap] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [feedback, setFeedback] = useState({});
  const [busyProvider, setBusyProvider] = useState('');
  const [pullRequests, setPullRequests] = useState([]);
  const [sentryIssues, setSentryIssues] = useState([]);

  const loadIntegrations = async () => {
    const res = await api.get('/integrations/status');
    setStatusMap(res.data.integrations);
    setFormValues((prev) => ({
      ...res.data.configMeta,
      ...prev,
    }));

    if (res.data.integrations.github) {
      api
        .get('/integrations/github/pulls')
        .then((r) => setPullRequests(r.data.pullRequests))
        .catch(() => {});
    }
    if (res.data.integrations.sentry) {
      api
        .get('/integrations/sentry/issues')
        .then((r) => setSentryIssues(r.data.issues))
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadIntegrations();
  }, []);

  const handleFieldChange = (name, value) => {
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveProvider = async (provider) => {
    setBusyProvider(`save:${provider.key}`);
    setFeedback((prev) => ({ ...prev, [provider.key]: null }));
    try {
      const payload = {};
      for (const f of provider.fields) {
        if (formValues[f.name]?.trim()) {
          payload[f.name] = formValues[f.name].trim();
        }
      }
      const res = await api.post('/integrations/config', payload);
      setStatusMap(res.data.integrations);
      setFeedback((prev) => ({
        ...prev,
        [provider.key]: { ok: true, text: 'Saved to server/.env' },
      }));
      await loadIntegrations();
    } catch (err) {
      setFeedback((prev) => ({
        ...prev,
        [provider.key]: {
          ok: false,
          text: err.response?.data?.message || 'Failed to save settings',
        },
      }));
    } finally {
      setBusyProvider('');
    }
  };

  const handleTestProvider = async (providerKey) => {
    setBusyProvider(`test:${providerKey}`);
    setFeedback((prev) => ({ ...prev, [providerKey]: null }));
    try {
      const res = await api.post(`/integrations/test/${providerKey}`);
      setFeedback((prev) => ({
        ...prev,
        [providerKey]: { ok: true, text: res.data.message },
      }));
    } catch (err) {
      setFeedback((prev) => ({
        ...prev,
        [providerKey]: {
          ok: false,
          text: err.response?.data?.message || 'Connection test failed',
        },
      }));
    } finally {
      setBusyProvider('');
    }
  };

  const handleImportSentryIssue = async (issue) => {
    const res = await api.post('/integrations/sentry/import', {
      issueId: issue.id,
      title: issue.title,
      culprit: issue.culprit,
      permalink: issue.permalink,
      level: issue.level,
    });
    navigate(`/bugs/${res.data.bug._id}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Developer Integrations</h1>
        <p className="text-sm text-slate-400">
          Configure and test Gemini, Sentry, GitHub, Cloudinary, and Resend credentials directly
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {PROVIDERS.map((provider) => {
          const active = Boolean(statusMap?.[provider.key]);
          const msg = feedback[provider.key];
          const isSaving = busyProvider === `save:${provider.key}`;
          const isTesting = busyProvider === `test:${provider.key}`;

          return (
            <div
              key={provider.key}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-sm text-white">{provider.label}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">{provider.description}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border shrink-0 ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {active ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Configured
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> Not Set
                    </>
                  )}
                </span>
              </div>

              <div className="space-y-2.5">
                {provider.fields.map((field) => (
                  <div key={field.name}>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">
                      {field.label}
                    </label>
                    <input
                      type={field.type}
                      value={formValues[field.name] || ''}
                      onChange={(e) => handleFieldChange(field.name, e.target.value)}
                      placeholder={
                        active && field.type === 'password'
                          ? '•••••••• (configured — paste to replace)'
                          : field.placeholder
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                ))}
              </div>

              {msg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs border ${
                    msg.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {msg.text}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleSaveProvider(provider)}
                  disabled={isSaving || isTesting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => handleTestProvider(provider.key)}
                  disabled={isSaving || isTesting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-200 transition"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  {isTesting ? 'Testing...' : 'Test Connection'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <h2 className="font-semibold text-sm text-white">Recent Sentry Issues</h2>
          {sentryIssues.length === 0 ? (
            <p className="text-xs text-slate-500">
              Save your Sentry credentials above to stream recent errors and import them as bugs.
            </p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {sentryIssues.slice(0, 8).map((issue) => (
                <li
                  key={issue.id}
                  className="border-b border-slate-800 pb-2.5 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="font-medium text-slate-200">{issue.title}</p>
                    <p className="text-slate-500">{issue.culprit}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleImportSentryIssue(issue)}
                    className="inline-flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-lg bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/30"
                  >
                    <Download className="w-3 h-3" />
                    Import Bug
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <h2 className="font-semibold text-sm text-white">Open GitHub Pull Requests</h2>
          {pullRequests.length === 0 ? (
            <p className="text-xs text-slate-500">
              Save your GitHub credentials above to view open repository pull requests.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {pullRequests.slice(0, 8).map((pr) => (
                <li key={pr.id} className="border-b border-slate-800 pb-2">
                  <a
                    href={pr.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-400 hover:underline font-medium"
                  >
                    #{pr.number} {pr.title}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
