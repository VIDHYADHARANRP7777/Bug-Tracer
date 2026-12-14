import { Play } from 'lucide-react';
import { formatDate } from '../../utils/formatters.js';

export default function ReproductionReplayPanel({
  reproductionRun,
  onReproduce,
  running,
  error,
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-sm text-white">Automated Playwright Reproduction</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Status:{' '}
            <span className="text-slate-300 font-medium">
              {reproductionRun?.status?.replace('_', ' ') || 'not run'}
            </span>
            {reproductionRun?.lastRunAt ? ` • Last run: ${formatDate(reproductionRun.lastRunAt)}` : ''}
          </p>
        </div>
        <button
          onClick={onReproduce}
          disabled={running}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold transition"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Running...' : 'Reproduce Bug'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-300">
          {error}
        </div>
      )}

      {reproductionRun?.logs?.length > 0 && (
        <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs text-slate-300 font-mono overflow-x-auto max-h-52">
          {reproductionRun.logs.join('\n')}
        </pre>
      )}
    </div>
  );
}
