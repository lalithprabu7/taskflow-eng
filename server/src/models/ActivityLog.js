import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, default: 'engineer' },
    action: {
      type: String,
      enum: [
        'session_started',
        'session_stopped',
        'task_created',
        'task_updated',
        'task_moved',
        'blocker_raised',
        'blocker_resolved',
        'comment_added',
        'standup_posted',
        'presence_changed',
        'project_repo_linked',
        'project_repo_updated',
        'member_updated',
        'workspace_scale_seeded',
      ],
      required: true,
    },
    issueKey: { type: String, default: '' },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    summary: { type: String, required: true, trim: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ workspaceId: 1, createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
