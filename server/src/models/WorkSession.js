import mongoose from 'mongoose';

const workSessionSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    startedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date, default: null },
    durationSeconds: { type: Number, default: 0, min: 0 },
    mode: {
      type: String,
      enum: ['deep_focus', 'pair_programming', 'code_review', 'debugging'],
      default: 'deep_focus',
    },
    note: { type: String, default: '', trim: true, maxlength: 200 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

workSessionSchema.index({ userId: 1, isActive: 1 });
workSessionSchema.index({ taskId: 1, startedAt: -1 });
workSessionSchema.index({ workspaceId: 1, isActive: 1, startedAt: -1 });

export const WorkSession = mongoose.model('WorkSession', workSessionSchema);
