import { ActivityLog } from '../models/index.js';

let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export function emitRealtime(event, payload) {
  if (ioInstance) {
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
    const entry = await ActivityLog.create({
      actorId: actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      issueKey,
      taskId,
      summary,
      metadata,
    });
    emitRealtime('activity:new', entry);
    return entry;
  } catch (err) {
    console.error('[Activity] Failed to log activity:', err.message);
    return null;
  }
}
