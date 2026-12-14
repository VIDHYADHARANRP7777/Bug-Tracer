import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bug, CheckCircle2, Clock } from 'lucide-react';
import api from '../api/axios.js';
import BugCard from '../components/bugs/BugCard.jsx';

const BarRow = ({ label, count, total, barClass = 'bg-indigo-500' }) => {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="capitalize text-slate-300">{label}</span>
        <span className="text-slate-400 font-medium">
          {count} ({pct}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    api.get('/analytics/summary').then((res) => setAnalytics(res.data.analytics));
  }, []);

  if (!analytics) {
    return <p className="text-slate-400 text-sm">Loading engineering analytics...</p>;
  }

  const severityColors = {
    critical: 'bg-rose-500',
    high: 'bg-orange-500',
    medium: 'bg-amber-500',
    low: 'bg-emerald-500',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Engineering Analytics</h1>
          <p className="text-sm text-slate-400">
            Monitor incoming issues, severity distribution, and resolution velocity
          </p>
        </div>
        <Link
          to="/bugs"
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition"
        >
          Open Triage Queue
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Total Bugs</p>
            <p className="text-3xl font-bold mt-2 text-white">{analytics.totalBugs}</p>
          </div>
          <Bug className="w-8 h-8 text-indigo-400/70" />
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Open Critical</p>
            <p className="text-3xl font-bold mt-2 text-rose-400">
              {analytics.openCriticalCount ?? 0}
            </p>
          </div>
          <AlertTriangle className="w-8 h-8 text-rose-400/70" />
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Resolution Rate</p>
            <p className="text-3xl font-bold mt-2 text-emerald-400">
              {analytics.resolutionRate}%
            </p>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-400/70" />
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Avg Resolution</p>
            <p className="text-3xl font-bold mt-2 text-cyan-300">
              {analytics.avgResolutionHours ?? 0}h
            </p>
          </div>
          <Clock className="w-8 h-8 text-cyan-400/70" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3.5">
          <h2 className="font-semibold text-sm text-white">Severity Breakdown</h2>
          {analytics.bySeverity.length === 0 ? (
            <p className="text-xs text-slate-500">No data yet.</p>
          ) : (
            analytics.bySeverity.map((item) => (
              <BarRow
                key={item._id}
                label={item._id}
                count={item.count}
                total={analytics.totalBugs}
                barClass={severityColors[item._id] || 'bg-indigo-500'}
              />
            ))
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3.5">
          <h2 className="font-semibold text-sm text-white">Status Pipeline</h2>
          {analytics.byStatus.length === 0 ? (
            <p className="text-xs text-slate-500">No data yet.</p>
          ) : (
            analytics.byStatus.map((item) => (
              <BarRow
                key={item._id}
                label={item._id.replace('_', ' ')}
                count={item.count}
                total={analytics.totalBugs}
                barClass="bg-violet-500"
              />
            ))
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3.5">
          <h2 className="font-semibold text-sm text-white">Categories (AI & Manual)</h2>
          {analytics.byCategory.length === 0 ? (
            <p className="text-xs text-slate-500">No data yet.</p>
          ) : (
            analytics.byCategory.map((item) => (
              <BarRow
                key={item._id || 'uncategorized'}
                label={item._id || 'uncategorized'}
                count={item.count}
                total={analytics.totalBugs}
                barClass="bg-cyan-500"
              />
            ))
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-white">Recent Bug Reports</h2>
        {analytics.recentBugs?.length ? (
          <div className="space-y-3">
            {analytics.recentBugs.map((bug) => (
              <BugCard key={bug._id} bug={bug} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No bugs reported yet.</p>
        )}
      </div>
    </div>
  );
}
