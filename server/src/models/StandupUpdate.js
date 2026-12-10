import mongoose from 'mongoose';

const standupUpdateSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dateKey: { type: String, required: true },
    yesterday: { type: String, required: true, trim: true, maxlength: 1000 },
    today: { type: String, required: true, trim: true, maxlength: 1000 },
    blockers: { type: String, default: 'None', trim: true, maxlength: 1000 },
    mood: {
      type: String,
      enum: ['energized', 'steady', 'stretched', 'blocked'],
      default: 'steady',
    },
    linkedTaskIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
  },
  { timestamps: true }
);

standupUpdateSchema.index({ dateKey: -1, userId: 1 });
standupUpdateSchema.index({ workspaceId: 1, createdAt: -1 });

export const StandupUpdate = mongoose.model('StandupUpdate', standupUpdateSchema);
