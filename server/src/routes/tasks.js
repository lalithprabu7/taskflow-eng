import express from 'express';
import { z } from 'zod';
import { Task, Project, Sprint, User, WorkSession } from '../models/index.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { emitRealtime, recordActivity } from '../utils/realtime.js';
import { getWorkspaceFilter } from '../utils/workspaceScope.js';
import { invalidateWorkspaceCache } from '../utils/cache.js';

const router = express.Router();

const createTaskSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(4000).optional(),
  projectId: z.string().min(1),
  sprintId: z.string().nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  status: z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done']).optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
  category: z.enum(['feature', 'bug', 'tech_debt', 'infra', 'security']).optional(),
  storyPoints: z.number().int().min(1).max(21).optional(),
  estimatedMinutes: z.number().int().min(15).max(10000).optional(),
  gitBranch: z.string().max(150).optional(),
  prUrl: z.string().max(300).optional(),
  prStatus: z.enum(['none', 'draft', 'open', 'ci_failing', 'ci_passing', 'merged']).optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.array(z.object({ title: z.string(), completed: z.boolean().optional() })).optional(),
});

// GET /api/tasks
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { projectId, sprintId, assigneeId, status, priority, blocked, q } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(250, Math.max(1, Number(req.query.limit) || 200));
    const filter = { ...getWorkspaceFilter(req.user) };

    if (projectId && projectId !== 'all') filter.projectId = projectId;
    if (sprintId && sprintId !== 'all') filter.sprintId = sprintId;
    if (assigneeId && assigneeId !== 'all') filter.assigneeId = assigneeId;
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (blocked === 'true') filter.isBlocked = true;
    if (q) {
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { issueKey: { $regex: q, $options: 'i' } },
        { gitBranch: { $regex: q, $options: 'i' } },
      ];
    }

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('projectId', 'key name color')
        .populate('sprintId', 'name status')
        .populate('assigneeId', 'name email role title avatarColor presenceStatus')
        .populate('reporterId', 'name email role')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Task.countDocuments(filter),
    ]);

    return res.json({
      tasks,
      pagination: {
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks
router.post('/', requireAuth, requirePermission('task:create'), async (req, res, next) => {
  try {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task data' });
    }

    const data = parsed.data;
    const project = await Project.findById(data.projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Generate next sequential issueKey for this project
    const existingProjectTasks = await Task.find({ projectId: project._id }).select('issueKey').lean();
    let maxNum = 100;
    for (const t of existingProjectTasks) {
      const parts = t.issueKey.split('-');
      const num = parseInt(parts[1], 10);
      if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
    const issueKey = `${project.key}-${maxNum + 1}`;

    let sprintId = data.sprintId || null;
    if (!sprintId) {
      const activeSprint = await Sprint.findOne({ status: 'active' }).select('_id');
      if (activeSprint) sprintId = activeSprint._id;
    }

    const task = await Task.create({
      ...data,
      workspaceId: req.user.workspaceId || project.workspaceId || null,
      issueKey,
      sprintId,
      reporterId: req.user._id,
      isBlocked: data.status === 'blocked',
      blockedAt: data.status === 'blocked' ? new Date() : null,
      gitBranch:
        data.gitBranch ||
        `feat/${issueKey.toLowerCase()}-${data.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 28)}`,
    });

    const populated = await Task.findById(task._id)
      .populate('projectId', 'key name color')
      .populate('sprintId', 'name status')
      .populate('assigneeId', 'name email role title avatarColor presenceStatus')
      .populate('reporterId', 'name email role')
      .lean();

    await recordActivity({
      actor: req.user,
      action: 'task_created',
      issueKey,
      taskId: task._id,
      summary: `created ${issueKey}: ${task.title}`,
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('task:updated', { type: 'created', task: populated }, req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'task_created' }, req.user.workspaceId);

    return res.status(201).json({ task: populated });
  } catch (err) {
    next(err);
  }
});

const updateTaskSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  description: z.string().max(4000).optional(),
  status: z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done']).optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
  category: z.enum(['feature', 'bug', 'tech_debt', 'infra', 'security']).optional(),
  assigneeId: z.string().nullable().optional(),
  sprintId: z.string().nullable().optional(),
  storyPoints: z.number().int().min(1).max(21).optional(),
  estimatedMinutes: z.number().int().min(15).max(10000).optional(),
  gitBranch: z.string().max(150).optional(),
  prUrl: z.string().max(300).optional(),
  prStatus: z.enum(['none', 'draft', 'open', 'ci_failing', 'ci_passing', 'merged']).optional(),
  isBlocked: z.boolean().optional(),
  blockerReason: z.string().max(1000).optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.array(z.object({ _id: z.string().optional(), title: z.string().min(1), completed: z.boolean().optional() })).optional(),
  dueDate: z.string().nullable().optional(),
});

// PATCH /api/tasks/:id
router.patch('/:id', requireAuth, requirePermission('task:update'), async (req, res, next) => {
  try {
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' });
    }

    const existing = await Task.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const previousStatus = existing.status;
    const previousBlocked = existing.isBlocked;

    const allowedFields = [
      'title',
      'description',
      'status',
      'priority',
      'category',
      'assigneeId',
      'sprintId',
      'storyPoints',
      'estimatedMinutes',
      'gitBranch',
      'prUrl',
      'prStatus',
      'isBlocked',
      'blockerReason',
      'tags',
      'subtasks',
      'dueDate',
    ];

    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        existing[key] = req.body[key];
      }
    }

    // Keep status & isBlocked synchronized
    if (req.body.status === 'blocked') {
      existing.isBlocked = true;
      if (!existing.blockedAt) existing.blockedAt = new Date();
    } else if (req.body.isBlocked === true && existing.status !== 'done') {
      existing.status = 'blocked';
      if (!existing.blockedAt) existing.blockedAt = new Date();
    } else if (req.body.isBlocked === false || (req.body.status && req.body.status !== 'blocked')) {
      existing.isBlocked = false;
      existing.blockerReason = '';
      existing.blockedAt = null;
    }

    await existing.save();

    // If assignee has an active blocker on this task, update their presence accordingly
    if (existing.assigneeId) {
      if (!previousBlocked && existing.isBlocked) {
        await User.findByIdAndUpdate(existing.assigneeId, {
          presenceStatus: 'blocked',
          currentNote: existing.blockerReason || `Blocked on ${existing.issueKey}`,
        });
      } else if (previousBlocked && !existing.isBlocked) {
        await User.findByIdAndUpdate(existing.assigneeId, {
          presenceStatus: 'active',
          currentNote: `Unblocked on ${existing.issueKey}`,
        });
      }
    }

    const populated = await Task.findById(existing._id)
      .populate('projectId', 'key name color')
      .populate('sprintId', 'name status')
      .populate('assigneeId', 'name email role title avatarColor presenceStatus')
      .populate('reporterId', 'name email role')
      .lean();

    // Record meaningful activity
    if (!previousBlocked && existing.isBlocked) {
      await recordActivity({
        actor: req.user,
        action: 'blocker_raised',
        issueKey: existing.issueKey,
        taskId: existing._id,
        summary: `flagged blocker on ${existing.issueKey}: ${existing.blockerReason || 'Needs TL assistance'}`,
      });
      emitRealtime('blocker:alert', { task: populated });
    } else if (previousBlocked && !existing.isBlocked) {
      await recordActivity({
        actor: req.user,
        action: 'blocker_resolved',
        issueKey: existing.issueKey,
        taskId: existing._id,
        summary: `resolved blocker on ${existing.issueKey}`,
      });
    } else if (previousStatus !== existing.status) {
      await recordActivity({
        actor: req.user,
        action: 'task_moved',
        issueKey: existing.issueKey,
        taskId: existing._id,
        summary: `moved ${existing.issueKey} from ${previousStatus.replace('_', ' ')} → ${existing.status.replace('_', ' ')}`,
      });
    }

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('task:updated', { type: 'updated', task: populated }, req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'task_updated' }, req.user.workspaceId);

    return res.json({ task: populated });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/:id/comments
router.post('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const body = (req.body.body || '').trim();
    if (!body) {
      return res.status(400).json({ error: 'Comment text cannot be empty' });
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    task.comments.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: req.user.role,
      body,
    });
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('projectId', 'key name color')
      .populate('sprintId', 'name status')
      .populate('assigneeId', 'name email role title avatarColor presenceStatus')
      .populate('reporterId', 'name email role')
      .lean();

    await recordActivity({
      actor: req.user,
      action: 'comment_added',
      issueKey: task.issueKey,
      taskId: task._id,
      summary: `commented on ${task.issueKey}: "${body.slice(0, 80)}${body.length > 80 ? '…' : ''}"`,
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('task:updated', { type: 'commented', task: populated }, req.user.workspaceId);
    return res.status(201).json({ task: populated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tasks/:id — Restricted via RBAC (task:delete)
router.delete('/:id', requireAuth, requirePermission('task:delete'), async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, ...getWorkspaceFilter(req.user) });
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await WorkSession.deleteMany({ taskId: task._id });
    await User.updateMany(
      { currentTask: task._id },
      { $set: { currentTask: null, activeSessionId: null, activeSessionStartedAt: null } }
    );

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('task:updated', { type: 'deleted', taskId: req.params.id }, req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'task_deleted' }, req.user.workspaceId);
    return res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
