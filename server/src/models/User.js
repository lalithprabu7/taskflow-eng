import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { getPermissionsForRole } from '../middleware/rbac.js';

const BCRYPT_SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['team_lead', 'engineer', 'qa', 'devops'],
      default: 'engineer',
    },
    title: { type: String, default: 'Software Engineer', trim: true },
    department: {
      type: String,
      enum: ['Platform', 'Frontend', 'Backend', 'DevOps', 'QA', 'Security'],
      default: 'Backend',
    },
    avatarColor: { type: String, default: '#6366F1' },
    skills: [{ type: String, trim: true }],
    capacityHoursPerWeek: { type: Number, default: 40, min: 5, max: 80 },

    // Real-time TL monitoring fields
    presenceStatus: {
      type: String,
      enum: ['deep_focus', 'active', 'in_review', 'blocked', 'idle', 'offline'],
      default: 'active',
    },
    currentTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    activeSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkSession', default: null },
    activeSessionStartedAt: { type: Date, default: null },
    currentNote: { type: String, default: '', trim: true, maxlength: 200 },
    lastHeartbeatAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, presenceStatus: 1 });
userSchema.index({ workspaceId: 1, presenceStatus: 1, name: 1 });
userSchema.index({ workspaceId: 1, department: 1 });

// Automatically hash password with bcrypt if modified and not already hashed
userSchema.pre('save', async function hashPasswordIfNeeded(next) {
  if (!this.isModified('passwordHash') || !this.passwordHash) {
    return next();
  }
  if (!/^\$2[aby]\$\d{2}\$/.test(this.passwordHash)) {
    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  }
  return next();
});

userSchema.statics.hashPassword = async function hashPassword(plainText) {
  const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
  return bcrypt.hash(plainText, salt);
};

userSchema.methods.comparePassword = async function comparePassword(plainText) {
  return bcrypt.compare(plainText, this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toObject();
  delete obj.passwordHash;
  obj.permissions = getPermissionsForRole(obj.role);
  return obj;
};

export const User = mongoose.model('User', userSchema);
