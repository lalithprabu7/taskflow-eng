import mongoose from 'mongoose';

const sprintSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    goal: { type: String, default: '', trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['planning', 'active', 'completed'],
      default: 'active',
    },
  },
  { timestamps: true }
);

sprintSchema.index({ projectId: 1, status: 1 });
sprintSchema.index({ workspaceId: 1, status: 1 });

export const Sprint = mongoose.model('Sprint', sprintSchema);
