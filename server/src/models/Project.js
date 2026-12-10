import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    key: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 8 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', trim: true },
    color: { type: String, default: '#6366F1' },
    repoUrl: { type: String, default: '' },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

projectSchema.index({ workspaceId: 1, status: 1 });

export const Project = mongoose.model('Project', projectSchema);
