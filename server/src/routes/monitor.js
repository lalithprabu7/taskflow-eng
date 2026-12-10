import express from 'express';
import { z } from 'zod';
import { User, Task, WorkSession, Sprint } from '../models/index.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { emitRealtime, recordActivity } from '../utils/realtime.js';
import { getWorkspaceFilter } from '../utils/workspaceScope.js';
import { getCached, invalidateWorkspaceCache, setCached, wsCacheKey } from '../utils/cache.js';

const router = express.Router();

// GET /api/monitor/live — Team Lead real-time cockpit ("Who is working right now")
router.get('/live', requireAuth, async (req, res, next) => {
  try {
    const wsFilter = getWorkspaceFilter(req.user);
    const cacheKey = wsCacheKey(req.user.workspaceId, 'monitor:live');
    let payload = getCached(cacheKey);

    if (!payload) {
      const now = new Date();
      const startOfToday = new Date(now);
      startOfToday.setHours(0, 0, 0, 0);

      const [users, activeSessions, todaySessions, blockedTasks, allTasks] = await Promise.all([
        User.find(wsFilter)
          .populate('currentTask', 'issueKey title status priority gitBranch prStatus projectId estimatedMinutes loggedMinutes')
          .sort({ role: -1, name: 1 })
          .lean(),
        WorkSession.find({ ...wsFilter, isActive: true })
          .populate('taskId', 'issueKey title status priority gitBranch prStatus')
          .populate('projectId', 'key name color')
          .lean(),
        WorkSession.find({ ...wsFilter, startedAt: { $gte: startOfToday } }).lean(),
        Task.find({ ...wsFilter, isBlocked: true, status: { $ne: 'done' } })
          .populate('assigneeId', 'name email role title avatarColor')
          .populate('projectId', 'key name color')
          .sort({ blockedAt: -1 })
          .limit(30)
          .lean(),
        Task.find(wsFilter).select('assigneeId status storyPoints loggedMinutes estimatedMinutes').lean(),
      ]);

      const activeByUser = new Map(activeSessions.map((s) => [s.userId.toString(), s]));

      const todaySecondsByUser = new Map();
      for (const s of todaySessions) {
        const uid = s.userId.toString();
        const elapsed = s.isActive
          ? Math.max(0, Math.floor((now.getTime() - new Date(s.startedAt).getTime()) / 1000))
          : s.durationSeconds || 0;
        todaySecondsByUser.set(uid, (todaySecondsByUser.get(uid) || 0) + elapsed);
      }

      const taskStatsByUser = new Map();
      for (const t of allTasks) {
        if (!t.assigneeId) continue;
        const uid = t.assigneeId.toString();
        const curr = taskStatsByUser.get(uid) || { total: 0, inProgress: 0, inReview: 0, blocked: 0, done: 0, points: 0 };
        curr.total += 1;
        curr.points += t.storyPoints || 0;
        if (t.status === 'in_progress') curr.inProgress += 1;
        if (t.status === 'in_review') curr.inReview += 1;
        if (t.status === 'blocked') curr.blocked += 1;
        if (t.status === 'done') curr.done += 1;
        taskStatsByUser.set(uid, curr);
      }

      const members = users.map((u) => {
        const uid = u._id.toString();
        const session = activeByUser.get(uid) || null;
        const activeElapsedSeconds = session
          ? Math.max(0, Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000))
          : 0;

        return {
          ...u,
          activeSession: session
            ? {
                ...session,
                elapsedSeconds: activeElapsedSeconds,
              }
            : null,
          todayLoggedMinutes: Math.round((todaySecondsByUser.get(uid) || 0) / 60),
          taskStats: taskStatsByUser.get(uid) || {
            total: 0,
            inProgress: 0,
            inReview: 0,
            blocked: 0,
            done: 0,
            points: 0,
          },
        };
      });

      const summary = {
        totalMembers: members.length,
        workingNowCount: members.filter((m) => ['deep_focus', 'active', 'in_review'].includes(m.presenceStatus)).length,
        deepFocusCount: members.filter((m) => m.presenceStatus === 'deep_focus').length,
        inReviewCount: members.filter((m) => m.presenceStatus === 'in_review').length,
        blockedCount: members.filter((m) => m.presenceStatus === 'blocked').length,
        idleCount: members.filter((m) => m.presenceStatus === 'idle' || m.presenceStatus === 'offline').length,
        activeTimersCount: activeSessions.length,
        openBlockersCount: blockedTasks.length,
        totalTodayMinutes: members.reduce((sum, m) => sum + m.todayLoggedMinutes, 0),
      };

      payload = {
        serverTime: now.toISOString(),
        summary,
        members,
        blockedTasks,
      };
      setCached(cacheKey, payload, 4000);
    }

    return res.json(payload);
  } catch (err) {
    next(err);
  }
});

// GET /api/monitor/analytics — Sprint velocity, status breakdown & engineer workload
router.get('/analytics', requireAuth, async (req, res, next) => {
  try {
    const wsFilter = getWorkspaceFilter(req.user);
    const cacheKey = wsCacheKey(req.user.workspaceId, 'monitor:analytics');
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const [tasks, users, activeSprint, totalSessionsCount] = await Promise.all([
      Task.find(wsFilter).populate('projectId', 'key name color').lean(),
      User.find(wsFilter).select('name role department avatarColor capacityHoursPerWeek').lean(),
      Sprint.findOne({ ...wsFilter, status: 'active' }).lean(),
      WorkSession.countDocuments(wsFilter),
    ]);

    const statusCounts = {
      backlog: 0,
      todo: 0,
      in_progress: 0,
      in_review: 0,
      blocked: 0,
      done: 0,
    };
    let totalPoints = 0;
    let completedPoints = 0;

    for (const t of tasks) {
      statusCounts[t.status] = (statusCounts[t.status] || 0) + 1;
      totalPoints += t.storyPoints || 0;
      if (t.status === 'done') completedPoints += t.storyPoints || 0;
    }

    const workload = users.map((u) => {
      const uid = u._id.toString();
      const userTasks = tasks.filter((t) => t.assigneeId?.toString() === uid);
      const assignedMinutes = userTasks
        .filter((t) => t.status !== 'done')
        .reduce((acc, t) => acc + (t.estimatedMinutes || 0), 0);
      const loggedMinutes = userTasks.reduce((acc, t) => acc + (t.loggedMinutes || 0), 0);

      return {
        userId: uid,
        name: u.name,
        role: u.role,
        department: u.department,
        avatarColor: u.avatarColor,
        activeTasks: userTasks.filter((t) => t.status !== 'done').length,
        completedTasks: userTasks.filter((t) => t.status === 'done').length,
        assignedPoints: userTasks.reduce((acc, t) => acc + (t.storyPoints || 0), 0),
        assignedHours: Number((assignedMinutes / 60).toFixed(1)),
        loggedHours: Number((loggedMinutes / 60).toFixed(1)),
        capacityHours: u.capacityHoursPerWeek || 40,
      };
    });

    // Build realistic 7-day cycle burndown series anchored on actual points
    const idealStep = totalPoints / 7;
    const remainingNow = Math.max(0, totalPoints - completedPoints);
    const burndown = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Today'].map((day, idx) => {
      const ideal = Math.max(0, Math.round(totalPoints - idealStep * idx));
      const actual =
        idx === 6
          ? remainingNow
          : Math.max(remainingNow, Math.round(totalPoints - (completedPoints * (idx + 1)) / 7));
      return { day, ideal, actual };
    });

    const projectBreakdownMap = new Map();
    for (const t of tasks) {
      const pKey = t.projectId?.key || 'GEN';
      const curr = projectBreakdownMap.get(pKey) || {
        key: pKey,
        name: t.projectId?.name || 'General',
        color: t.projectId?.color || '#6366F1',
        total: 0,
        done: 0,
        loggedMinutes: 0,
      };
      curr.total += 1;
      if (t.status === 'done') curr.done += 1;
      curr.loggedMinutes += t.loggedMinutes || 0;
      projectBreakdownMap.set(pKey, curr);
    }

    const analyticsPayload = {
      activeSprint,
      totalTasks: tasks.length,
      totalPoints,
      completedPoints,
      completionRate: totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0,
      totalSessionsCount,
      statusCounts,
      workload,
      burndown,
      projectBreakdown: Array.from(projectBreakdownMap.values()),
    };
    setCached(cacheKey, analyticsPayload, 6000);
    return res.json(analyticsPayload);
  } catch (err) {
    next(err);
  }
});

// POST /api/monitor/presence — Update user's live presence status & note
const presenceSchema = z.object({
  presenceStatus: z.enum(['deep_focus', 'active', 'in_review', 'blocked', 'idle', 'offline']),
  currentNote: z.string().max(200).optional(),
  targetUserId: z.string().optional(),
});

router.post('/presence', requireAuth, async (req, res, next) => {
  try {
    const parsed = presenceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid presence status' });
    }

    const { presenceStatus, currentNote, targetUserId } = parsed.data;
    const userIdToUpdate =
      targetUserId && req.user.role === 'team_lead' ? targetUserId : req.user._id;

    const updated = await User.findByIdAndUpdate(
      userIdToUpdate,
      {
        presenceStatus,
        ...(currentNote !== undefined ? { currentNote } : {}),
        lastHeartbeatAt: new Date(),
      },
      { new: true }
    ).populate('currentTask', 'issueKey title status priority');

    if (!updated) {
      return res.status(404).json({ error: 'User not found' });
    }

    await recordActivity({
      actor: req.user,
      action: 'presence_changed',
      summary: `switched ${updated.name}'s status to ${presenceStatus.replace('_', ' ')}${currentNote ? ` — "${currentNote}"` : ''}`,
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'presence_changed', userId: updated._id }, req.user.workspaceId);
    return res.json({ user: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/monitor/nudge — Team Lead pings an engineer or requests a sync
router.post('/nudge', requireAuth, requirePermission('monitor:nudge'), async (req, res, next) => {
  try {
    const { targetUserId, message, issueKey } = req.body;
    if (!targetUserId || !message) {
      return res.status(400).json({ error: 'targetUserId and message are required' });
    }

    const target = await User.findById(targetUserId).select('name email role');
    if (!target) {
      return res.status(404).json({ error: 'Target team member not found' });
    }

    emitRealtime(
      'tl:nudge',
      {
        fromName: req.user.name,
        targetUserId: target._id.toString(),
        targetName: target.name,
        issueKey: issueKey || null,
        message,
        createdAt: new Date().toISOString(),
      },
      req.user.workspaceId
    );

    await recordActivity({
      actor: req.user,
      action: 'comment_added',
      issueKey: issueKey || '',
      summary: `sent TL check-in ping to ${target.name}: "${message}"`,
    });

    return res.json({ sent: true, targetName: target.name });
  } catch (err) {
    next(err);
  }
});

export default router;
