import { ActivityLog } from '../models/index.js';

let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export function emitRealtime(event, payload, workspaceId = null) {
  if (!ioInstance) return;
  if (workspaceId) {
    ioInstance.to(`workspace:${workspaceId.toString()}`).emit(event, payload);
  } else {
    ioInstance.emit(event, payload);
  }
}

export async function recordActivity({
  actor,
  action,
  issueKey = '',
  taskId = null,
  summary,
  metadata = {},
}) {
  try {
    const workspaceId = actor?.workspaceId || null;
    const entry = await ActivityLog.create({
      workspaceId,
      actorId: actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      issueKey,
      taskId,
      summary,
      metadata,
    });
    emitRealtime('activity:new', entry, workspaceId);
    return entry;
  } catch (err) {
    console.error('[Activity] Failed to log activity:', err.message);
    return null;
  }
}
