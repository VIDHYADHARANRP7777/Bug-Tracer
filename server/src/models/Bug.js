import mongoose from 'mongoose';

const reproductionStepSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true },
    action: { type: String, required: true, trim: true },
    selector: { type: String, default: '' },
    value: { type: String, default: '' },
    expectedResult: { type: String, default: '' },
  },
  { _id: false }
);

const networkLogSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    method: { type: String, default: 'GET' },
    status: { type: Number },
    durationMs: { type: Number },
    errorMessage: { type: String, default: '' },
  },
  { _id: false }
);

const screenshotSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    caption: { type: String, default: '' },
    source: { type: String, enum: ['upload', 'playwright'], default: 'upload' },
  },
  { _id: false }
);

const bugSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    targetUrl: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['open', 'triaged', 'in_progress', 'reproduced', 'resolved', 'closed'],
      default: 'open',
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    category: {
      type: String,
      default: 'uncategorized',
      trim: true,
    },
    reproductionSteps: {
      type: [reproductionStepSchema],
      default: [],
    },
    browserInfo: {
      name: { type: String, default: '' },
      version: { type: String, default: '' },
      os: { type: String, default: '' },
      viewport: { type: String, default: '' },
      userAgent: { type: String, default: '' },
    },
    consoleErrors: {
      type: [String],
      default: [],
    },
    networkLogs: {
      type: [networkLogSchema],
      default: [],
    },
    screenshots: {
      type: [screenshotSchema],
      default: [],
    },
    aiAnalysis: {
      summary: { type: String, default: '' },
      classifiedCategory: { type: String, default: '' },
      suggestedSeverity: { type: String, default: '' },
      debuggingSteps: { type: [String], default: [] },
      probableRootCause: { type: String, default: '' },
      relatedBugIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Bug' }],
      analyzedAt: { type: Date },
    },
    sentryLink: {
      issueId: { type: String, default: '' },
      eventId: { type: String, default: '' },
      permalink: { type: String, default: '' },
      stackTrace: { type: String, default: '' },
    },
    githubLink: {
      repoUrl: { type: String, default: '' },
      branch: { type: String, default: 'main' },
      issueNumber: { type: Number },
      issueUrl: { type: String, default: '' },
      prNumber: { type: Number },
      prUrl: { type: String, default: '' },
      repo: { type: String, default: '' },
      lastCommitSha: { type: String, default: '' },
      lastCommitMessage: { type: String, default: '' },
      lastPushedAt: { type: Date },
    },
    customerAssist: {
      canSelfResolve: { type: Boolean, default: false },
      summary: { type: String, default: '' },
      quickFixSteps: { type: [String], default: [] },
      developerNeededReason: { type: String, default: '' },
      lastQuestion: { type: String, default: '' },
      answer: { type: String, default: '' },
      assistedAt: { type: Date },
    },
    reproductionRun: {
      status: {
        type: String,
        enum: ['not_run', 'running', 'reproduced', 'not_reproduced', 'error'],
        default: 'not_run',
      },
      logs: { type: [String], default: [] },
      lastRunAt: { type: Date },
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const Bug = mongoose.model('Bug', bugSchema);
