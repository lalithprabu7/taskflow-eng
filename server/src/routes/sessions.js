import express from 'express';
import { z } from 'zod';
import { WorkSession, Task, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { emitRealtime, recordActivity } from '../utils/realtime.js';
import { getWorkspaceFilter } from '../utils/workspaceScope.js';
import { invalidateWorkspaceCache } from '../utils/cache.js';

const router = express.Router();

const startSessionSchema = z.object({
  taskId: z.string().min(1),
  mode: z.enum(['deep_focus', 'pair_programming', 'code_review', 'debugging']).optional(),
  note: z.string().max(200).optional(),
});

async function closeActiveSessionsForUser(userId) {
  const activeSessions = await WorkSession.find({ userId, isActive: true });
  const now = new Date();

  for (const s of activeSessions) {
    const durationSeconds = Math.max(1, Math.floor((now.getTime() - s.startedAt.getTime()) / 1000));
    s.endedAt = now;
    s.durationSeconds = durationSeconds;
    s.isActive = false;
    await s.save();

    const minutesToAdd = Math.max(1, Math.round(durationSeconds / 60));
    await Task.findByIdAndUpdate(s.taskId, { $inc: { loggedMinutes: minutesToAdd } });
  }
  return activeSessions.length;
}

// POST /api/sessions/start — Start live focus timer on a task
router.post('/start', requireAuth, async (req, res, next) => {
  try {
    const parsed = startSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid taskId is required' });
    }

    const { taskId, mode = 'deep_focus', note } = parsed.data;
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Close any prior live session cleanly
    await closeActiveSessionsForUser(req.user._id);

    // Move task automatically to in_progress if it was in backlog/todo
    if (['backlog', 'todo'].includes(task.status)) {
      task.status = 'in_progress';
      await task.save();
    }

    const session = await WorkSession.create({
      workspaceId: req.user.workspaceId || null,
      userId: req.user._id,
      taskId: task._id,
      projectId: task.projectId,
      startedAt: new Date(),
      mode,
      note: note || task.title,
      isActive: true,
    });

    const presenceMap = {
      deep_focus: 'deep_focus',
      code_review: 'in_review',
      pair_programming: 'active',
      debugging: 'deep_focus',
    };

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        presenceStatus: presenceMap[mode] || 'deep_focus',
        currentTask: task._id,
        activeSessionId: session._id,
        activeSessionStartedAt: session.startedAt,
        currentNote: note || `Working on ${task.issueKey}`,
        lastHeartbeatAt: new Date(),
      },
      { new: true }
    ).populate('currentTask', 'issueKey title status priority gitBranch prStatus');

    await recordActivity({
      actor: req.user,
      action: 'session_started',
      issueKey: task.issueKey,
      taskId: task._id,
      summary: `started ${mode.replace('_', ' ')} session on ${task.issueKey} (${task.title})`,
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'session_started', userId: req.user._id }, req.user.workspaceId);
    emitRealtime('task:updated', { type: 'session_started', taskId: task._id }, req.user.workspaceId);

    return res.status(201).json({
      session,
      user: updatedUser.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/sessions/stop — Stop current active focus timer
router.post('/stop', requireAuth, async (req, res, next) => {
  try {
    const active = await WorkSession.findOne({ userId: req.user._id, isActive: true }).populate(
      'taskId',
      'issueKey title'
    );

    if (!active) {
      return res.status(200).json({ stopped: false, message: 'No active work session' });
    }

    const now = new Date();
    const durationSeconds = Math.max(1, Math.floor((now.getTime() - active.startedAt.getTime()) / 1000));
    active.endedAt = now;
    active.durationSeconds = durationSeconds;
    active.isActive = false;
    await active.save();

    const minutesToAdd = Math.max(1, Math.round(durationSeconds / 60));
    if (active.taskId) {
      await Task.findByIdAndUpdate(active.taskId._id, { $inc: { loggedMinutes: minutesToAdd } });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        presenceStatus: req.body.nextPresence || 'active',
        activeSessionId: null,
        activeSessionStartedAt: null,
        currentNote: req.body.note || 'Paused focus session',
        lastHeartbeatAt: now,
      },
      { new: true }
    ).populate('currentTask', 'issueKey title status priority');

    await recordActivity({
      actor: req.user,
      action: 'session_stopped',
      issueKey: active.taskId?.issueKey || '',
      taskId: active.taskId?._id || null,
      summary: `logged ${minutesToAdd}m on ${active.taskId?.issueKey || 'task'}`,
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'session_stopped', userId: req.user._id }, req.user.workspaceId);
    return res.json({
      stopped: true,
      durationSeconds,
      minutesLogged: minutesToAdd,
      user: updatedUser.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/sessions
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { userId, taskId } = req.query;
    const filter = { ...getWorkspaceFilter(req.user) };
    if (userId) filter.userId = userId;
    if (taskId) filter.taskId = taskId;

    const sessions = await WorkSession.find(filter)
      .populate('userId', 'name role title avatarColor')
      .populate('taskId', 'issueKey title status')
      .populate('projectId', 'key name color')
      .sort({ startedAt: -1 })
      .limit(50)
      .lean();

    return res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

export default router;
