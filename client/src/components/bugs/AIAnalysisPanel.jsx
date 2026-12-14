import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export default function AIAnalysisPanel({ aiAnalysis, onAnalyze, analyzing, error }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <h3 className="font-semibold text-sm text-white">Gemini AI Analysis</h3>
        </div>
        {onAnalyze && (
          <button
            onClick={onAnalyze}
            disabled={analyzing}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold transition"
          >
            {analyzing ? 'Analyzing...' : aiAnalysis?.summary ? 'Re-Analyze' : 'Run AI Analysis'}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-300">
          {error}
        </div>
      )}

      {aiAnalysis?.summary ? (
        <div className="space-y-3 text-sm text-slate-300">
          <p className="leading-relaxed">{aiAnalysis.summary}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700">
              Category: <strong>{aiAnalysis.classifiedCategory}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 capitalize">
              Suggested Severity: <strong>{aiAnalysis.suggestedSeverity}</strong>
            </span>
          </div>
          {aiAnalysis.probableRootCause && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-300">
              <strong className="text-indigo-300 block mb-1">Probable Root Cause</strong>
              {aiAnalysis.probableRootCause}
            </div>
          )}
          {aiAnalysis.debuggingSteps?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-200 mb-1.5">Suggested Debug Steps</p>
              <ul className="list-disc list-inside text-xs text-slate-400 space-y-1">
                {aiAnalysis.debuggingSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          )}
          {aiAnalysis.relatedBugIds?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-200 mb-1.5">Potentially Related Issues</p>
              <div className="flex flex-wrap gap-2">
                {aiAnalysis.relatedBugIds.map((rel) => {
                  const relId = typeof rel === 'object' ? rel._id : rel;
                  const relTitle = typeof rel === 'object' ? rel.title : relId;
                  return (
                    <Link
                      key={relId}
                      to={`/bugs/${relId}`}
                      className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20"
                    >
                      {relTitle}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Run Gemini AI analysis to classify severity, summarize logs, detect related issues, and suggest debugging steps.
        </p>
      )}
    </div>
  );
}
