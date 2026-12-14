import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Monitor,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import api from '../../api/axios.js';

export default function BugForm({ onSubmit, submitting, error, isCustomer = false }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [branch, setBranch] = useState('main');
  const [severity, setSeverity] = useState('medium');
  const [consoleErrorsText, setConsoleErrorsText] = useState('');
  const [networkLogsText, setNetworkLogsText] = useState('');
  const [steps, setSteps] = useState([
    { order: 1, action: 'click', selector: '', value: '', expectedResult: '' },
  ]);
  const [files, setFiles] = useState([]);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiAssist, setAiAssist] = useState(null);

  const previews = useMemo(
    () => Array.from(files).map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    [files]
  );

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      { order: prev.length + 1, action: 'click', selector: '', value: '', expectedResult: '' },
    ]);
  };

  const updateStep = (index, field, value) => {
    setSteps((prev) =>
      prev.map((step, i) => (i === index ? { ...step, [field]: value } : step))
    );
  };

  const removeStep = (index) => {
    setSteps((prev) =>
      prev.filter((_, i) => i !== index).map((s, idx) => ({ ...s, order: idx + 1 }))
    );
  };

  const handleAskAi = async () => {
    if (!title.trim() && !description.trim()) {
      setAiError('Enter a short title or description first so AI can help.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await api.post('/bugs/ai-assist', {
        title,
        description,
        targetUrl,
        consoleErrors: consoleErrorsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      });
      setAiAssist(res.data.assist);
      if (res.data.assist?.suggestedSeverity) {
        setSeverity(res.data.assist.suggestedSeverity);
      }
    } catch (err) {
      setAiError(err.response?.data?.message || 'AI troubleshooter is unavailable');
    } finally {
      setAiLoading(false);
    }
  };

  const buildFormData = (overrideStatus) => {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('targetUrl', targetUrl);
    formData.append('severity', severity);
    if (overrideStatus) {
      formData.append('status', overrideStatus);
    }
    if (repoUrl.trim()) {
      formData.append('repoUrl', repoUrl.trim());
      formData.append('branch', branch.trim() || 'main');
    }
    if (aiAssist) {
      formData.append('customerAssist', JSON.stringify(aiAssist));
    }
    formData.append(
      'browserInfo',
      JSON.stringify({
        userAgent: navigator.userAgent,
        os: navigator.platform,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
      })
    );
    formData.append(
      'consoleErrors',
      JSON.stringify(
        consoleErrorsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
      )
    );

    if (networkLogsText.trim()) {
      try {
        JSON.parse(networkLogsText);
        formData.append('networkLogs', networkLogsText);
      } catch {
        formData.append(
          'networkLogs',
          JSON.stringify(
            networkLogsText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
              .map((url) => ({ url, method: 'GET', status: 500 }))
          )
        );
      }
    }

    formData.append(
      'reproductionSteps',
      JSON.stringify(
        steps.filter((s) => s.action.trim() || s.selector.trim() || s.expectedResult.trim())
      )
    );
    Array.from(files).forEach((file) => formData.append('screenshots', file));
    return formData;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(buildFormData());
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 max-w-4xl rounded-2xl border border-slate-800 bg-slate-900/60 p-6 md:p-8"
    >
      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5">
        <Monitor className="w-4 h-4 text-cyan-400 shrink-0" />
        <span>
          Environment auto-captured: {navigator.platform} • {window.innerWidth}x{window.innerHeight}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {isCustomer ? 'What went wrong? (Short Title)' : 'Bug Title'}
          </label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Checkout button throws 500 on empty coupon"
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {isCustomer ? 'Impact / Urgency' : 'Severity'}
          </label>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm"
          >
            <option value="low">Low — Minor cosmetic issue</option>
            <option value="medium">Medium — Workaround exists</option>
            <option value="high">High — Major feature broken</option>
            <option value="critical">Critical — Blocking / Crash</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {isCustomer ? 'Page URL where this happened' : 'Target Application URL'}
          </label>
          <input
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://staging.example.com/checkout"
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            GitHub Branch (optional)
          </label>
          <input
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            placeholder="main"
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
          <GitBranch className="w-3.5 h-3.5 text-indigo-400" />
          GitHub Repository URL (optional — lets a developer pull, fix & commit)
        </label>
        <input
          type="url"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          placeholder="https://github.com/owner/repository"
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">
          {isCustomer ? 'Describe what happened vs what you expected' : 'Technical Description'}
        </label>
        <textarea
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe expected vs actual behavior..."
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm"
        />
      </div>

      {/* Customer & Developer Pre-Submit AI Troubleshooter */}
      <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <div>
              <p className="text-xs font-semibold text-white">AI Quick-Fix Troubleshooter</p>
              <p className="text-[11px] text-slate-400">
                Check if this is a quick self-fix before sending it to a developer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAskAi}
            disabled={aiLoading}
            className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white transition"
          >
            {aiLoading ? 'Checking with AI...' : 'Ask AI Troubleshooter'}
          </button>
        </div>

        {aiError && (
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            {aiError}
          </p>
        )}

        {aiAssist && (
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full border font-medium ${
                  aiAssist.canSelfResolve
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                }`}
              >
                {aiAssist.canSelfResolve
                  ? 'Likely Quick Self-Fix'
                  : 'Developer Investigation Recommended'}
              </span>
            </div>
            <p className="text-slate-200 leading-relaxed">{aiAssist.summary}</p>
            {aiAssist.quickFixSteps?.length > 0 && (
              <div>
                <p className="font-semibold text-cyan-300 mb-1">Try these steps:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-300">
                  {aiAssist.quickFixSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
            {aiAssist.developerNeededReason && (
              <p className="text-slate-400">
                <strong className="text-slate-300">Note:</strong> {aiAssist.developerNeededReason}
              </p>
            )}
            <div className="pt-1 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting || !title.trim() || !description.trim()}
                onClick={() => onSubmit(buildFormData('resolved'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                This Fixed My Issue (Save as Resolved)
              </button>
            </div>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-slate-300">
            {isCustomer ? 'Steps to Reproduce' : 'Reproduction Steps (Playwright-ready)'}
          </label>
          <button
            type="button"
            onClick={addStep}
            className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Add Step
          </button>
        </div>
        <div className="space-y-2">
          {steps.map((step, index) => (
            <div key={step.order} className="grid grid-cols-12 gap-2 items-center">
              <span className="col-span-1 text-xs text-slate-500 text-center">#{step.order}</span>
              {isCustomer ? (
                <>
                  <input
                    value={step.action}
                    onChange={(e) => updateStep(index, 'action', e.target.value)}
                    placeholder="What did you click or do?"
                    className="col-span-6 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
                  />
                  <input
                    value={step.expectedResult}
                    onChange={(e) => updateStep(index, 'expectedResult', e.target.value)}
                    placeholder="Expected result"
                    className="col-span-4 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
                  />
                </>
              ) : (
                <>
                  <select
                    value={step.action}
                    onChange={(e) => updateStep(index, 'action', e.target.value)}
                    className="col-span-2 rounded-lg bg-slate-950 border border-slate-700 px-2 py-2 text-xs"
                  >
                    <option value="click">click</option>
                    <option value="fill">fill</option>
                    <option value="wait">wait</option>
                  </select>
                  <input
                    value={step.selector}
                    onChange={(e) => updateStep(index, 'selector', e.target.value)}
                    placeholder="CSS selector (e.g. #submit)"
                    className="col-span-4 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs"
                  />
                  <input
                    value={step.value}
                    onChange={(e) => updateStep(index, 'value', e.target.value)}
                    placeholder="Value or wait ms"
                    className="col-span-4 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs"
                  />
                </>
              )}
              <button
                type="button"
                onClick={() => removeStep(index)}
                className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {!isCustomer && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Console Errors (one per line)
            </label>
            <textarea
              rows={3}
              value={consoleErrorsText}
              onChange={(e) => setConsoleErrorsText(e.target.value)}
              placeholder="TypeError: Cannot read properties of undefined"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Failed Network URLs or JSON Array
            </label>
            <textarea
              rows={3}
              value={networkLogsText}
              onChange={(e) => setNetworkLogsText(e.target.value)}
              placeholder="https://api.example.com/checkout"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-2">
          Attach Screenshots (up to 5 images)
        </label>
        <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/60 hover:border-indigo-500/60 p-5 cursor-pointer transition">
          <UploadCloud className="w-6 h-6 text-indigo-400 mb-1.5" />
          <span className="text-xs text-slate-300">Click to select PNG, JPG, or WebP screenshots</span>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => setFiles(e.target.files)}
            className="hidden"
          />
        </label>
        {previews.length > 0 && (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {previews.map((item) => (
              <div
                key={item.name}
                className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950"
              >
                <img src={item.url} alt={item.name} className="w-full h-24 object-cover" />
                <p className="text-[11px] text-slate-400 truncate px-2 py-1">{item.name}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className={`px-6 py-2.5 rounded-xl font-semibold text-sm text-white shadow-lg transition disabled:opacity-50 ${
          isCustomer
            ? 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-500/20'
            : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20'
        }`}
      >
        {submitting ? 'Submitting Bug Report...' : 'Submit Bug Report to Developer'}
      </button>
    </form>
  );
}
