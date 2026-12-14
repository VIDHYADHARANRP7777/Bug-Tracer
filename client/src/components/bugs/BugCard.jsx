import { Link } from 'react-router-dom';
import { Camera, PlayCircle, Sparkles, User } from 'lucide-react';
import { severityBadgeClass, statusBadgeClass, formatDate } from '../../utils/formatters.js';

export default function BugCard({ bug, hideAssignee = false }) {
  return (
    <Link
      to={`/bugs/${bug._id}`}
      className="group block rounded-2xl border border-slate-800/90 bg-slate-900/60 hover:bg-slate-900 p-5 hover:border-indigo-500/50 transition shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-slate-100 group-hover:text-indigo-300 transition">
              {bug.title}
            </h3>
            {bug.aiAnalysis?.summary && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                <Sparkles className="w-3 h-3" />
                AI Triaged
              </span>
            )}
            {bug.reproductionRun?.status === 'reproduced' && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <PlayCircle className="w-3 h-3" />
                Reproduced
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 line-clamp-2 leading-relaxed">{bug.description}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
      </div>

      <div className="mt-4 pt-3 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1 text-slate-400">
            <User className="w-3.5 h-3.5" />
            {bug.reporter?.name || 'Reporter'}
          </span>
          {!hideAssignee && bug.assignee && (
            <span className="text-indigo-300/90">Assigned: {bug.assignee.name}</span>
          )}
          {bug.category && bug.category !== 'uncategorized' && (
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              {bug.category}
            </span>
          )}
          {bug.screenshots?.length > 0 && (
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Camera className="w-3.5 h-3.5" />
              {bug.screenshots.length}
            </span>
          )}
        </div>
        <span>{formatDate(bug.createdAt)}</span>
      </div>
    </Link>
  );
}
