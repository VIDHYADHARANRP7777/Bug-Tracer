import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bug, Sparkles, Terminal, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-900/30 via-slate-950 to-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-xl overflow-hidden shadow-2xl">
        <div className="p-8 bg-gradient-to-br from-indigo-600/20 via-slate-900 to-cyan-900/20 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-medium">
              <Bug className="w-4 h-4" />
              BugTrace AI Platform
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Intelligent Bug Triage & Reproduction
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Dedicated workspaces for both <strong className="text-cyan-300">Customers</strong> reporting issues and{' '}
              <strong className="text-indigo-300">Developers</strong> debugging with AI and automated browser replay.
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>Gemini AI root-cause analysis & duplicate detection</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Playwright step replay with console & network capture</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Real-time collaboration via Socket.IO</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5 flex flex-col justify-center">
          <div>
            <h2 className="text-xl font-bold text-white">Sign in to your account</h2>
            <p className="text-xs text-slate-400 mt-1">
              You will be routed to your Customer or Developer workspace automatically
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-semibold text-sm text-white shadow-lg shadow-indigo-500/20 transition"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>

          <p className="text-xs text-slate-400 text-center">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-indigo-400 hover:underline font-medium">
              Create one
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
