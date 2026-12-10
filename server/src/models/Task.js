import mongoose from 'mongoose';

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const commentSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, default: 'engineer' },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

const taskSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    issueKey: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', trim: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    sprintId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done'],
      default: 'todo',
    },
    priority: {
      type: String,
      enum: ['urgent', 'high', 'medium', 'low'],
      default: 'medium',
    },
    category: {
      type: String,
      enum: ['feature', 'bug', 'tech_debt', 'infra', 'security'],
      default: 'feature',
    },
    storyPoints: { type: Number, default: 3, min: 1, max: 21 },
    estimatedMinutes: { type: Number, default: 240, min: 15 },
    loggedMinutes: { type: Number, default: 0, min: 0 },
    gitBranch: { type: String, default: '', trim: true },
    prUrl: { type: String, default: '', trim: true },
    prStatus: {
      type: String,
      enum: ['none', 'draft', 'open', 'ci_failing', 'ci_passing', 'merged'],
      default: 'none',
    },
    isBlocked: { type: Boolean, default: false },
    blockerReason: { type: String, default: '', trim: true },
    blockedAt: { type: Date, default: null },
    tags: [{ type: String, trim: true }],
    subtasks: [subtaskSchema],
    comments: [commentSchema],
    dueDate: { type: Date, default: null },
  },
  { timestamps: true }
);

taskSchema.index({ projectId: 1, status: 1 });
taskSchema.index({ assigneeId: 1, status: 1 });
taskSchema.index({ sprintId: 1 });
taskSchema.index({ workspaceId: 1, status: 1, updatedAt: -1 });
taskSchema.index({ workspaceId: 1, isBlocked: 1 });

export const Task = mongoose.model('Task', taskSchema);
