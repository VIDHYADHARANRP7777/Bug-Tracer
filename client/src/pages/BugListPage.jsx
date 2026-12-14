import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios.js';
import BugCard from '../components/bugs/BugCard.jsx';

export default function BugListPage() {
  const [bugs, setBugs] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [assignedToMe, setAssignedToMe] = useState(false);

  useEffect(() => {
    const params = {};
    if (search) params.search = search;
    if (status) params.status = status;
    if (severity) params.severity = severity;
    if (assignedToMe) params.assignedToMe = 'true';
    api.get('/bugs', { params }).then((res) => setBugs(res.data.bugs));
  }, [search, status, severity, assignedToMe]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Engineering Triage Queue</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect customer & internal bug reports, assign owners, and run AI/Playwright triage
          </p>
        </div>
        <Link
          to="/bugs/new"
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold transition"
        >
          + Log New Bug
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or description..."
          className="flex-1 min-w-[220px] rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="triaged">Triaged</option>
          <option value="in_progress">In Progress</option>
          <option value="reproduced">Reproduced</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm"
        >
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs text-slate-300 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={assignedToMe}
            onChange={(e) => setAssignedToMe(e.target.checked)}
            className="rounded border-slate-600 bg-slate-950"
          />
          Assigned to me
        </label>
      </div>

      <div className="space-y-3">
        {bugs.length === 0 ? (
          <p className="text-sm text-slate-500">No bugs match the current filter.</p>
        ) : (
          bugs.map((bug) => <BugCard key={bug._id} bug={bug} />)
        )}
      </div>
    </div>
  );
}
