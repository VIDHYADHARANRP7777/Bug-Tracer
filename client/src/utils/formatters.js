export const formatDate = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatRoleLabel = (role) => {
  if (role === 'reporter') return 'Customer';
  if (role === 'admin') return 'Admin';
  return 'Developer';
};

export const severityBadgeClass = (severity) => {
  const map = {
    critical: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    high: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    medium: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };
  return map[severity] || 'bg-slate-800 text-slate-300 border-slate-700';
};

export const statusBadgeClass = (status) => {
  const map = {
    open: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    triaged: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
    in_progress: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
    reproduced: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/40',
    resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    closed: 'bg-slate-600/25 text-slate-300 border-slate-500/40',
  };
  return map[status] || 'bg-slate-800 text-slate-300 border-slate-700';
};

export const resolveAssetUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const origin = apiUrl.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
};
