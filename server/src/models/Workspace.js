import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    inviteCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    plan: {
      type: String,
      enum: ['starter', 'startup', 'enterprise'],
      default: 'startup',
    },
    maxSeats: { type: Number, default: 250, min: 5, max: 5000 },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);
