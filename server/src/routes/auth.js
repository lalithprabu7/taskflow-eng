import express from 'express';
import { z } from 'zod';
import { Project, Sprint, User, Workspace } from '../models/index.js';
import {
  requireAuth,
  requireRole,
  requirePermission,
  ROLE_PERMISSIONS,
  hasPermission,
  signToken,
} from '../middleware/auth.js';
import { getRecentRequestCycles } from '../middleware/requestCycle.js';
import { DEFAULT_INVITE_CODE, generateInviteCode } from '../utils/workspaceScope.js';
import { invalidateWorkspaceCache } from '../utils/cache.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['team_lead', 'engineer', 'qa', 'devops']).optional(),
  title: z.string().max(80).optional(),
  department: z.enum(['Platform', 'Frontend', 'Backend', 'DevOps', 'QA', 'Security']).optional(),
  workspaceMode: z.enum(['join', 'create']).optional(),
  inviteCode: z.string().max(24).optional(),
  workspaceName: z.string().max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const AVATAR_COLORS = ['#007AFF', '#34C759', '#5856D6', '#FF3B30', '#FF9500', '#AF52DE', '#00C7BE'];

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration payload' });
    }

    const {
      name,
      email,
      password,
      role,
      title,
      department,
      workspaceMode = 'join',
      inviteCode,
      workspaceName,
    } = parsed.data;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    let targetWorkspace = null;
    let effectiveRole = role || 'engineer';

    if (workspaceMode === 'create' && workspaceName && workspaceName.trim().length >= 2) {
      const cleanName = workspaceName.trim();
      const baseSlug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) || 'workspace';
      let slug = baseSlug;
      let idx = 1;
      while (await Workspace.exists({ slug })) {
        slug = `${baseSlug}-${idx++}`;
      }
      targetWorkspace = await Workspace.create({
        name: cleanName,
        slug,
        inviteCode: generateInviteCode(),
        plan: 'startup',
        maxSeats: 250,
      });
      effectiveRole = 'team_lead';
    } else {
      const code = (inviteCode || DEFAULT_INVITE_CODE).trim().toUpperCase();
      targetWorkspace = await Workspace.findOne({ inviteCode: code });
      if (!targetWorkspace) {
        return res.status(404).json({ error: `Workspace invite code "${code}" not found` });
      }
      const seatCount = await User.countDocuments({ workspaceId: targetWorkspace._id });
      if (seatCount >= (targetWorkspace.maxSeats || 250)) {
        return res.status(403).json({ error: 'Workspace seat limit reached. Upgrade plan for additional seats.' });
      }
    }

    const passwordHash = await User.hashPassword(password);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      workspaceId: targetWorkspace._id,
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: effectiveRole,
      title: title || (effectiveRole === 'team_lead' ? 'Engineering Team Lead' : 'Software Engineer'),
      department: department || 'Backend',
      avatarColor,
      presenceStatus: 'active',
      lastHeartbeatAt: new Date(),
    });

    if (workspaceMode === 'create' && targetWorkspace) {
      targetWorkspace.ownerId = user._id;
      await targetWorkspace.save();

      let streamKey = targetWorkspace.slug.replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 5) || 'TEAM';
      let suffix = 1;
      while (await Project.exists({ key: streamKey })) {
        streamKey = `${streamKey.slice(0, 4)}${suffix++}`;
      }
      const starterProject = await Project.create({
        workspaceId: targetWorkspace._id,
        key: streamKey,
        name: `${targetWorkspace.name} Core`,
        description: 'Primary engineering delivery stream',
        color: '#007AFF',
        leadId: user._id,
        members: [user._id],
        status: 'active',
      });
      await Sprint.create({
        workspaceId: targetWorkspace._id,
        name: 'Cycle 1 — Launch Sprint',
        projectId: starterProject._id,
        goal: 'Ship initial core engineering milestones',
        startDate: new Date(),
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'active',
      });
    } else if (targetWorkspace) {
      await Project.updateMany(
        { workspaceId: targetWorkspace._id, status: 'active' },
        { $addToSet: { members: user._id } }
      );
    }

    invalidateWorkspaceCache(targetWorkspace._id);

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
      workspace: targetWorkspace,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and password are required' });
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    user.lastHeartbeatAt = new Date();
    if (user.presenceStatus === 'offline') {
      user.presenceStatus = 'active';
    }
    await user.save();

    const populated = await User.findById(user._id).populate('currentTask', 'issueKey title status priority');
    const token = signToken(user);

    return res.json({
      token,
      user: populated.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/demo-accounts (core seeded squad for quick showcase login)
router.get('/demo-accounts', async (_req, res, next) => {
  try {
    const defaultWs = await Workspace.findOne({ inviteCode: DEFAULT_INVITE_CODE }).select('_id').lean();
    const filter = {
      ...(defaultWs ? { workspaceId: defaultWs._id } : {}),
      email: { $not: /@scale\.taskflow\.dev$/i },
    };
    const users = await User.find(filter)
      .select('name email role title department avatarColor presenceStatus')
      .sort({ role: -1, name: 1 })
      .limit(10);
    return res.json({ accounts: users });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/demo-login
router.post('/demo-login', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email required' });
    }
    const user = await User.findOne({ email: email.toLowerCase() }).populate(
      'currentTask',
      'issueKey title status priority gitBranch'
    );
    if (!user) {
      return res.status(404).json({ error: 'Demo user not found' });
    }
    user.lastHeartbeatAt = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [user, workspace] = await Promise.all([
      User.findById(req.user._id).populate(
        'currentTask',
        'issueKey title status priority gitBranch prStatus'
      ),
      req.user.workspaceId ? Workspace.findById(req.user.workspaceId).lean() : null,
    ]);
    return res.json({
      user: user.toSafeJSON(),
      workspace,
      authContext: req.authContext,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/profile — Update current engineer's profile, skills & weekly capacity
const profileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  title: z.string().min(2).max(80).optional(),
  department: z.enum(['Platform', 'Frontend', 'Backend', 'DevOps', 'QA', 'Security']).optional(),
  skills: z.array(z.string().trim().min(1).max(32)).max(12).optional(),
  capacityHoursPerWeek: z.number().int().min(5).max(80).optional(),
  avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' });
    }

    const updated = await User.findByIdAndUpdate(req.user._id, parsed.data, { new: true }).populate(
      'currentTask',
      'issueKey title status priority gitBranch prStatus'
    );
    invalidateWorkspaceCache(req.user.workspaceId);
    return res.json({ user: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/change-password — Verify current password via bcrypt & re-hash new password (12 rounds)
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid currentPassword and newPassword (min 6 chars) required' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const matches = await user.comparePassword(parsed.data.currentPassword);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect', code: 'INVALID_CURRENT_PASSWORD' });
    }

    user.passwordHash = await User.hashPassword(parsed.data.newPassword);
    await user.save();

    return res.json({
      updated: true,
      message: 'Password updated securely with bcrypt (12 salt rounds)',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      presenceStatus: 'offline',
      lastHeartbeatAt: new Date(),
    });
    return res.json({
      loggedOut: true,
      requestId: req.requestId || null,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/verify — Middleware test endpoint for Authentication & Request-Response Cycle
router.get('/verify', requireAuth, (req, res) => {
  return res.json({
    authenticated: true,
    requestId: req.requestId || null,
    authContext: req.authContext,
    tokenIssuedAt: req.tokenPayload?.iat ? new Date(req.tokenPayload.iat * 1000).toISOString() : null,
    tokenExpiresAt: req.tokenPayload?.exp ? new Date(req.tokenPayload.exp * 1000).toISOString() : null,
    user: req.user.toSafeJSON(),
  });
});

// GET /api/auth/rbac/matrix — Inspect RBAC role-permission matrix
router.get('/rbac/matrix', requireAuth, requirePermission('rbac:inspect'), (req, res) => {
  return res.json({
    requestId: req.requestId || null,
    currentRole: req.user.role,
    grantedPermissions: req.permissions,
    matrix: ROLE_PERMISSIONS,
  });
});

// GET /api/auth/rbac/test-lead — Middleware test endpoint for Team Lead RBAC enforcement
router.get('/rbac/test-lead', requireAuth, requireRole('team_lead'), (req, res) => {
  return res.json({
    authorized: true,
    message: 'Team Lead RBAC check passed',
    role: req.user.role,
    requestId: req.requestId || null,
  });
});

// GET /api/auth/rbac/test-permission/:permission — Dynamic permission check via RBAC middleware
router.get('/rbac/test-permission/:permission', requireAuth, (req, res) => {
  const perm = req.params.permission;
  const allowed = hasPermission(req.user.role, perm);
  if (!allowed) {
    return res.status(403).json({
      authorized: false,
      error: `Insufficient permissions. Missing: ${perm}`,
      code: 'FORBIDDEN_PERMISSION',
      currentRole: req.user.role,
      grantedPermissions: req.permissions,
      requestId: req.requestId || null,
    });
  }
  return res.json({
    authorized: true,
    permission: perm,
    currentRole: req.user.role,
    requestId: req.requestId || null,
  });
});

// GET /api/auth/cycles — Team Lead inspection of recent Request-Response Cycle traces
router.get('/cycles', requireAuth, requireRole('team_lead'), (req, res) => {
  const limit = Number(req.query.limit) || 20;
  return res.json({
    requestId: req.requestId || null,
    cycles: getRecentRequestCycles(limit),
  });
});

export default router;
