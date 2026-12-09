import express from 'express';
import { z } from 'zod';
import { User } from '../models/index.js';
import {
  requireAuth,
  requireRole,
  requirePermission,
  ROLE_PERMISSIONS,
  hasPermission,
  signToken,
} from '../middleware/auth.js';
import { getRecentRequestCycles } from '../middleware/requestCycle.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['team_lead', 'engineer', 'qa', 'devops']).optional(),
  title: z.string().max(80).optional(),
  department: z.enum(['Platform', 'Frontend', 'Backend', 'DevOps', 'QA', 'Security']).optional(),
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

    const { name, email, password, role, title, department } = parsed.data;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await User.hashPassword(password);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: role || 'engineer',
      title: title || (role === 'team_lead' ? 'Engineering Team Lead' : 'Software Engineer'),
      department: department || 'Backend',
      avatarColor,
      presenceStatus: 'active',
      lastHeartbeatAt: new Date(),
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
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

// GET /api/auth/demo-accounts (for instant hackathon/product showcase switching)
router.get('/demo-accounts', async (_req, res, next) => {
  try {
    const users = await User.find({})
      .select('name email role title department avatarColor presenceStatus')
      .sort({ role: -1, name: 1 });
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
    const user = await User.findById(req.user._id).populate(
      'currentTask',
      'issueKey title status priority gitBranch prStatus'
    );
    return res.json({
      user: user.toSafeJSON(),
      authContext: req.authContext,
    });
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
