import { useState } from 'react';
import { CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';

export default function CustomerAIAssistPanel({
  customerAssist,
  bugStatus,
  onAskAi,
  onToggleResolved,
  loading,
  error,
}) {
  const [question, setQuestion] = useState('');

  const handleAsk = async (e) => {
    e.preventDefault();
    await onAskAi(question);
    setQuestion('');
  };

  const isResolved = bugStatus === 'resolved' || bugStatus === 'closed';

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/70 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <h3 className="font-semibold text-sm text-white">AI Self-Service Troubleshooter</h3>
        </div>

        <button
          type="button"
          onClick={() => onToggleResolved(isResolved ? 'open' : 'resolved')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
            isResolved
              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
        >
          {isResolved ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" /> Reopen Issue
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved by Me
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-300">
          {error}
        </div>
      )}

      {customerAssist?.summary ? (
        <div className="space-y-2.5 text-xs text-slate-300">
          <p className="text-sm text-slate-200">{customerAssist.summary}</p>
          {customerAssist.answer && (
            <div className="rounded-xl bg-cyan-950/30 border border-cyan-500/30 p-3 text-cyan-100">
              <strong className="block text-cyan-300 mb-1">AI Answer:</strong>
              {customerAssist.answer}
            </div>
          )}
          {customerAssist.quickFixSteps?.length > 0 && (
            <div>
              <p className="font-semibold text-slate-200 mb-1">Quick-Fix Steps:</p>
              <ol className="list-decimal list-inside space-y-1 text-slate-400">
                {customerAssist.quickFixSteps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-400">
          Ask Gemini AI for quick troubleshooting steps if you want to try resolving this yourself.
        </p>
      )}

      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask AI a follow-up question (e.g. how to clear site cache?)..."
          className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white transition"
        >
          {loading ? 'Thinking...' : 'Ask AI'}
        </button>
      </form>
    </div>
  );
}
