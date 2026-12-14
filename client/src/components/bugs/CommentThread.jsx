import { useState } from 'react';
import { Send } from 'lucide-react';
import { formatDate, formatRoleLabel } from '../../utils/formatters.js';

export default function CommentThread({ comments, onAddComment, onTyping, typingUser }) {
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      await onAddComment(body);
      setBody('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-white">Real-time Collaboration Thread</h3>
        {typingUser && (
          <span className="text-xs text-cyan-400 animate-pulse">{typingUser} is typing...</span>
        )}
      </div>

      <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
        {comments.length === 0 ? (
          <p className="text-xs text-slate-500">No comments yet. Start collaborating below.</p>
        ) : (
          comments.map((comment) => {
            const isReporter = comment.author?.role === 'reporter';
            return (
              <div
                key={comment._id}
                className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5"
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-200">{comment.author?.name}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${
                        isReporter
                          ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                          : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                      }`}
                    >
                      {formatRoleLabel(comment.author?.role)}
                    </span>
                  </div>
                  <span>{formatDate(comment.createdAt)}</span>
                </div>
                <p className="text-sm text-slate-300 whitespace-pre-wrap">{comment.body}</p>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            onTyping?.();
          }}
          placeholder="Write an update or debugging note..."
          className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold transition"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
}
