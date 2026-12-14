import { formatDate } from '../../utils/formatters.js';

export default function DebugHistoryTimeline({ history = [] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
      <h3 className="font-semibold text-sm">Debugging History</h3>
      {history.length === 0 ? (
        <p className="text-xs text-slate-500">No activity recorded yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {history.map((item) => (
            <li key={item._id} className="text-xs border-l-2 border-indigo-500/50 pl-3 py-0.5">
              <p className="text-slate-200">{item.details || item.action}</p>
              <p className="text-slate-500">
                {item.actor?.name || 'System'} • {formatDate(item.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
