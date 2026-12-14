import { NavLink } from 'react-router-dom';
import { BarChart3, Bug, ClipboardList, PlusCircle, Settings } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

const developerNav = [
  { to: '/', label: 'Analytics Overview', icon: BarChart3 },
  { to: '/bugs', label: 'Triage Queue', icon: Bug },
  { to: '/bugs/new', label: 'Log New Bug', icon: PlusCircle },
  { to: '/settings', label: 'Integrations', icon: Settings },
];

const customerNav = [
  { to: '/', label: 'My Bug Reports', icon: ClipboardList },
  { to: '/bugs/new', label: 'Report an Issue', icon: PlusCircle },
];

export default function Sidebar() {
  const { user } = useAuth();
  const isCustomer = user?.role === 'reporter';
  const navItems = isCustomer ? customerNav : developerNav;

  return (
    <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-slate-900/40 p-4 flex flex-col justify-between">
      <div className="space-y-1.5">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {isCustomer ? 'Support Menu' : 'Developer Tools'}
        </p>
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? isCustomer
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm'
                    : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            {label}
          </NavLink>
        ))}
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 text-xs text-slate-400 space-y-1">
        <p className="font-semibold text-slate-200">
          {isCustomer ? 'Live Support Sync' : 'AI & Auto-Repro Ready'}
        </p>
        <p className="leading-relaxed">
          {isCustomer
            ? 'Track status changes and chat directly with engineers in real time.'
            : 'Analyze stack traces with Gemini and replay steps via Playwright.'}
        </p>
      </div>
    </aside>
  );
}
