import mongoose from 'mongoose';

const debugHistorySchema = new mongoose.Schema(
  {
    bug: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bug',
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'status_changed',
        'assigned',
        'ai_analyzed',
        'reproduction_run',
        'sentry_linked',
        'github_linked',
        'repo_pulled',
        'repo_committed',
        'customer_resolved',
        'comment_added',
      ],
    },
    details: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

export const DebugHistory = mongoose.model('DebugHistory', debugHistorySchema);
