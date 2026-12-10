import crypto from 'crypto';
import {
  ActivityLog,
  Project,
  Sprint,
  StandupUpdate,
  Task,
  User,
  WorkSession,
  Workspace,
} from '../models/index.js';

export const DEFAULT_INVITE_CODE = 'SANGAM-HQ';

export function getWorkspaceFilter(user) {
  if (user?.workspaceId) {
    return { workspaceId: user.workspaceId };
  }
  return {};
}

export function generateInviteCode(prefix = 'TF') {
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${token.slice(0, 4)}-${token.slice(4)}`;
}

export async function ensureDefaultWorkspaceAndBackfill() {
  let defaultWs = await Workspace.findOne({ inviteCode: DEFAULT_INVITE_CODE });
  if (!defaultWs) {
    const firstLead = await User.findOne({ role: 'team_lead' }).sort({ createdAt: 1 }).select('_id');
    defaultWs = await Workspace.create({
      name: 'Sangam Engineering HQ',
      slug: 'sangam-hq',
      inviteCode: DEFAULT_INVITE_CODE,
      description: 'Multi-squad software engineering organization',
      plan: 'startup',
      maxSeats: 250,
      ownerId: firstLead?._id || null,
    });
  }

  const missingFilter = { $or: [{ workspaceId: null }, { workspaceId: { $exists: false } }] };
  const update = { $set: { workspaceId: defaultWs._id } };

  await Promise.all([
    User.updateMany(missingFilter, update),
    Project.updateMany(missingFilter, update),
    Sprint.updateMany(missingFilter, update),
    Task.updateMany(missingFilter, update),
    StandupUpdate.updateMany(missingFilter, update),
    WorkSession.updateMany(missingFilter, update),
    ActivityLog.updateMany(missingFilter, update),
  ]);

  return defaultWs;
}
