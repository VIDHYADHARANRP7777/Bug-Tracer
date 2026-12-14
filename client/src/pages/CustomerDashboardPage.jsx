import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, PlusCircle, Ticket } from 'lucide-react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import BugCard from '../components/bugs/BugCard.jsx';

export default function CustomerDashboardPage() {
  const { user } = useAuth();
  const [bugs, setBugs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = statusFilter ? { status: statusFilter } : {};
    api
      .get('/bugs', { params })
      .then((res) => setBugs(res.data.bugs))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  const resolvedCount = bugs.filter((b) =>
    ['resolved', 'closed'].includes(b.status)
  ).length;
  const activeCount = bugs.length - resolvedCount;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-950/60 via-slate-900 to-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Customer Support Portal
          </p>
          <h1 className="text-2xl font-bold text-white">Welcome back, {user?.name}</h1>
          <p className="text-sm text-slate-300">
            Submit issues with screenshots and track live engineering updates in one place.
          </p>
        </div>

        <Link
          to="/bugs/new"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          Report an Issue
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Total Submitted</p>
            <p className="text-3xl font-bold mt-1 text-white">{bugs.length}</p>
          </div>
          <Ticket className="w-8 h-8 text-cyan-400/70" />
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">In Progress</p>
            <p className="text-3xl font-bold mt-1 text-amber-300">{activeCount}</p>
          </div>
          <Clock className="w-8 h-8 text-amber-400/70" />
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Resolved</p>
            <p className="text-3xl font-bold mt-1 text-emerald-400">{resolvedCount}</p>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-400/70" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Your Bug Reports</h2>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="triaged">Triaged</option>
          <option value="in_progress">In Progress</option>
          <option value="reproduced">Reproduced</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading your reports...</p>
      ) : bugs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center space-y-3">
          <p className="text-sm text-slate-300 font-medium">No bug reports submitted yet</p>
          <p className="text-xs text-slate-500">
            Found something unexpected? Submit a bug report and our engineering team will inspect it.
          </p>
          <Link
            to="/bugs/new"
            className="inline-block px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white"
          >
            Submit Your First Bug
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {bugs.map((bug) => (
            <BugCard key={bug._id} bug={bug} hideAssignee />
          ))}
        </div>
      )}
    </div>
  );
}
