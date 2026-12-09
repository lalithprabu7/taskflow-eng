import express from 'express';
import { z } from 'zod';
import { Task, User, Project, Sprint, StandupUpdate } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import {
  architectTicketWithAI,
  buildBlockerTriage,
  buildSprintBrief,
} from '../services/intelligenceEngine.js';

const router = express.Router();

// GET /api/intelligence/brief — Live Executive Sprint Risk, Rebalance & Standup Digest
router.get('/brief', requireAuth, async (_req, res, next) => {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    const [tasks, users, activeSprint, standups] = await Promise.all([
      Task.find({})
        .populate('projectId', 'key name color')
        .populate('assigneeId', 'name email role title avatarColor presenceStatus')
        .lean(),
      User.find({}).lean(),
      Sprint.findOne({ status: 'active' }).lean(),
      StandupUpdate.find({ dateKey: todayKey }).lean(),
    ]);

    const brief = buildSprintBrief({
      tasks,
      users,
      sprint: activeSprint,
      standups,
    });

    return res.json(brief);
  } catch (err) {
    next(err);
  }
});

// POST /api/intelligence/architect-ticket — AI Ticket Architect from natural language
const architectSchema = z.object({
  prompt: z.string().min(6, 'Describe what needs to be engineered (at least 6 characters)').max(1200),
});

router.post('/architect-ticket', requireAuth, async (req, res, next) => {
  try {
    const parsed = architectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prompt' });
    }

    const [projects, users, tasks] = await Promise.all([
      Project.find({ status: 'active' }).lean(),
      User.find({}).lean(),
      Task.find({ status: { $ne: 'done' } }).select('assigneeId status storyPoints estimatedMinutes').lean(),
    ]);

    const result = await architectTicketWithAI({
      prompt: parsed.data.prompt,
      projects,
      users,
      tasks,
    });

    return res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/intelligence/triage-blocker — AI Blocker Triage Playbook + Pairing Suggestion
const triageSchema = z.object({
  taskId: z.string().min(1),
});

router.post('/triage-blocker', requireAuth, async (req, res, next) => {
  try {
    const parsed = triageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'taskId is required' });
    }

    const [task, users, tasks] = await Promise.all([
      Task.findById(parsed.data.taskId).populate('assigneeId', 'name role department').lean(),
      User.find({}).lean(),
      Task.find({ status: { $ne: 'done' } }).select('assigneeId status storyPoints estimatedMinutes').lean(),
    ]);

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const triage = buildBlockerTriage({ task, users, tasks });
    return res.json(triage);
  } catch (err) {
    next(err);
  }
});

export default router;
