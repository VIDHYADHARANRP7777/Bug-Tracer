import { Bug, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatRoleLabel } from '../../utils/formatters.js';

export default function Navbar() {
  const { user, logout } = useAuth();
  const isCustomer = user?.role === 'reporter';

  return (
    <header className="h-16 border-b border-slate-800/80 bg-slate-900/85 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <div
          className={`p-2 rounded-xl border ${
            isCustomer
              ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400'
              : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
          }`}
        >
          <Bug className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-base tracking-tight text-white">BugTrace AI</span>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                isCustomer
                  ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                  : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
              }`}
            >
              {isCustomer ? 'Customer Portal' : 'Engineering Workspace'}
            </span>
          </div>
        </div>
      </div>

      {user && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-1.5">
            {isCustomer ? (
              <UserCheck className="w-4 h-4 text-cyan-400" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
            )}
            <div className="text-left leading-tight">
              <p className="text-xs font-semibold text-slate-100">{user.name}</p>
              <p className="text-[11px] text-slate-400">{formatRoleLabel(user.role)}</p>
            </div>
          </div>

          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      )}
    </header>
  );
}
