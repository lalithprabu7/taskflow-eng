import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  Project,
  Sprint,
  StandupUpdate,
  ActivityLog,
  Task,
  User,
  Workspace,
} from '../models/index.js';
import { requireAuth, requirePermission, requireRole } from '../middleware/auth.js';
import { emitRealtime, recordActivity } from '../utils/realtime.js';
import { generateInviteCode, getWorkspaceFilter } from '../utils/workspaceScope.js';
import { getCached, invalidateWorkspaceCache, setCached, wsCacheKey } from '../utils/cache.js';

const router = express.Router();

function parseGitHubRepo(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  const ghMatch = trimmed.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s?#]+)/i);
  if (ghMatch) {
    return {
      owner: ghMatch[1],
      repo: ghMatch[2],
      cleanUrl: `https://github.com/${ghMatch[1]}/${ghMatch[2]}`,
    };
  }
  const shortMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  if (shortMatch) {
    return {
      owner: shortMatch[1],
      repo: shortMatch[2],
      cleanUrl: `https://github.com/${shortMatch[1]}/${shortMatch[2]}`,
    };
  }
  return null;
}

async function ghFetch(url) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'TaskFlow-OS-Repo-Tracker',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) {
    throw new Error(`GitHub HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchGitHubPulse(rawUrl) {
  const parsed = parseGitHubRepo(rawUrl);
  if (!parsed) {
    return {
      provider: 'custom',
      reachable: false,
      cleanUrl: rawUrl || '',
      reason: 'Custom or non-GitHub repository URL',
      stats: null,
      commits: [],
      pulls: [],
      issues: [],
      branches: [],
    };
  }

  const { owner, repo, cleanUrl } = parsed;
  const base = `https://api.github.com/repos/${owner}/${repo}`;

  try {
    const [repoInfo, commitsRaw, pullsRaw, issuesRaw, branchesRaw] = await Promise.all([
      ghFetch(base),
      ghFetch(`${base}/commits?per_page=8`).catch(() => []),
      ghFetch(`${base}/pulls?state=open&per_page=8`).catch(() => []),
      ghFetch(`${base}/issues?state=open&per_page=10`).catch(() => []),
      ghFetch(`${base}/branches?per_page=8`).catch(() => []),
    ]);

    const commits = Array.isArray(commitsRaw)
      ? commitsRaw.map((c) => ({
          sha: String(c.sha || '').slice(0, 7),
          message: String(c.commit?.message || '').split('\n')[0],
          author: c.commit?.author?.name || c.author?.login || owner,
          avatarUrl: c.author?.avatar_url || '',
          date: c.commit?.author?.date || new Date().toISOString(),
          url: c.html_url || cleanUrl,
        }))
      : [];

    const pulls = Array.isArray(pullsRaw)
      ? pullsRaw.map((p) => ({
          number: p.number,
          title: p.title,
          author: p.user?.login || owner,
          avatarUrl: p.user?.avatar_url || '',
          branch: p.head?.ref || '',
          state: p.draft ? 'draft' : 'open',
          createdAt: p.created_at,
          url: p.html_url,
        }))
      : [];

    const issues = Array.isArray(issuesRaw)
      ? issuesRaw
          .filter((i) => !i.pull_request)
          .slice(0, 8)
          .map((i) => ({
            number: i.number,
            title: i.title,
            author: i.user?.login || owner,
            labels: Array.isArray(i.labels) ? i.labels.map((l) => l.name).slice(0, 3) : [],
            createdAt: i.created_at,
            url: i.html_url,
          }))
      : [];

    const branches = Array.isArray(branchesRaw) ? branchesRaw.map((b) => b.name) : [];

    return {
      provider: 'github',
      reachable: true,
      owner,
      repo,
      cleanUrl,
      stats: {
        fullName: repoInfo.full_name,
        description: repoInfo.description || '',
        stars: repoInfo.stargazers_count || 0,
        forks: repoInfo.forks_count || 0,
        openIssues: repoInfo.open_issues_count || 0,
        defaultBranch: repoInfo.default_branch || 'main',
        language: repoInfo.language || 'TypeScript',
        updatedAt: repoInfo.pushed_at || repoInfo.updated_at,
        ownerAvatar: repoInfo.owner?.avatar_url || '',
        isPrivate: Boolean(repoInfo.private),
      },
      commits,
      pulls,
      issues,
      branches,
    };
  } catch (err) {
    return {
      provider: 'github',
      reachable: false,
      owner,
      repo,
      cleanUrl,
      reason: err instanceof Error ? err.message : 'Unable to reach GitHub API',
      stats: null,
      commits: [],
      pulls: [],
      issues: [],
      branches: [],
    };
  }
}

// GET /api/workspace/bootstrap — Initial workspace, projects, sprints, team members, standups & activities
router.get('/bootstrap', requireAuth, async (req, res, next) => {
  try {
    const wsFilter = getWorkspaceFilter(req.user);
    const cacheKey = wsCacheKey(req.user.workspaceId, 'workspace:bootstrap');
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const todayKey = new Date().toISOString().slice(0, 10);

    const [workspace, projects, sprints, users, standups, activities, totalMembers] = await Promise.all([
      req.user.workspaceId ? Workspace.findById(req.user.workspaceId).lean() : null,
      Project.find({ ...wsFilter, status: 'active' }).populate('leadId', 'name email role').lean(),
      Sprint.find(wsFilter).sort({ startDate: -1 }).lean(),
      User.find(wsFilter)
        .select('name email role title department avatarColor skills capacityHoursPerWeek presenceStatus currentNote')
        .sort({ role: -1, name: 1 })
        .limit(250)
        .lean(),
      StandupUpdate.find(wsFilter)
        .populate('userId', 'name role title department avatarColor')
        .populate('linkedTaskIds', 'issueKey title status')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      ActivityLog.find(wsFilter).sort({ createdAt: -1 }).limit(50).lean(),
      User.countDocuments(wsFilter),
    ]);

    const payload = {
      todayKey,
      workspace: workspace ? { ...workspace, memberCount: totalMembers } : null,
      projects,
      sprints,
      users,
      standups,
      activities,
    };
    setCached(cacheKey, payload, 4000);
    return res.json(payload);
  } catch (err) {
    next(err);
  }
});

// POST /api/workspace/projects
router.post('/projects', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      key: z.string().min(2).max(8),
      name: z.string().min(2).max(100),
      description: z.string().max(500).optional(),
      color: z.string().optional(),
      repoUrl: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data' });
    }

    const existing = await Project.findOne({ key: parsed.data.key.toUpperCase() });
    if (existing) {
      return res.status(409).json({ error: `Project key ${parsed.data.key.toUpperCase()} already exists` });
    }

    const allUsers = await User.find(getWorkspaceFilter(req.user)).select('_id');
    const project = await Project.create({
      ...parsed.data,
      workspaceId: req.user.workspaceId || null,
      key: parsed.data.key.toUpperCase(),
      leadId: req.user._id,
      members: allUsers.map((u) => u._id),
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    return res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

// POST /api/workspace/projects/track-repo — Connect & track a repository link directly
router.post('/projects/track-repo', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      repoUrl: z.string().min(3).max(300),
      key: z.string().min(2).max(8).optional(),
      name: z.string().min(2).max(100).optional(),
      color: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid repository URL (e.g., https://github.com/owner/repo)' });
    }

    const gh = parseGitHubRepo(parsed.data.repoUrl);
    const cleanUrl = gh ? gh.cleanUrl : parsed.data.repoUrl.trim();
    const repoPulse = await fetchGitHubPulse(cleanUrl);

    const existingByUrl = await Project.findOne({ ...getWorkspaceFilter(req.user), repoUrl: cleanUrl });
    if (existingByUrl) {
      return res.json({ project: existingByUrl, repoPulse, alreadyTracked: true });
    }

    const baseKey = (
      parsed.data.key ||
      (gh ? gh.repo.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) : 'REPO')
    )
      .toUpperCase()
      .padEnd(2, 'X');

    let candidateKey = baseKey.slice(0, 8);
    let suffix = 1;
    while (await Project.exists({ key: candidateKey })) {
      candidateKey = `${baseKey.slice(0, 6)}${suffix}`;
      suffix += 1;
    }

    const colors = ['#007AFF', '#5856D6', '#34C759', '#AF52DE', '#FF9500', '#00C7BE'];
    const allUsers = await User.find(getWorkspaceFilter(req.user)).select('_id');
    const project = await Project.create({
      workspaceId: req.user.workspaceId || null,
      key: candidateKey,
      name: parsed.data.name || repoPulse.stats?.fullName || (gh ? `${gh.owner}/${gh.repo}` : cleanUrl),
      description:
        repoPulse.stats?.description ||
        `Tracked repository stream connected via ${cleanUrl}`,
      color: parsed.data.color || colors[Math.floor(Math.random() * colors.length)],
      repoUrl: cleanUrl,
      leadId: req.user._id,
      members: allUsers.map((u) => u._id),
      status: 'active',
    });

    await recordActivity({
      actor: req.user,
      action: 'project_repo_linked',
      summary: `connected repository ${project.name} (${cleanUrl}) as stream ${project.key}`,
    });
    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'repo_tracked', projectId: project._id }, req.user.workspaceId);

    return res.status(201).json({ project, repoPulse });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/workspace/projects/:id — Attach or update repoUrl on an existing stream
router.patch('/projects/:id', requireAuth, requirePermission('project:update'), async (req, res, next) => {
  try {
    const schema = z.object({
      repoUrl: z.string().max(300).optional(),
      name: z.string().min(2).max(100).optional(),
      color: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid project update payload' });
    }

    const update = { ...parsed.data };
    if (typeof update.repoUrl === 'string') {
      const gh = parseGitHubRepo(update.repoUrl);
      update.repoUrl = gh ? gh.cleanUrl : update.repoUrl.trim();
    }

    const project = await Project.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!project) {
      return res.status(404).json({ error: 'Project stream not found' });
    }

    await recordActivity({
      actor: req.user,
      action: 'project_repo_updated',
      summary: `updated repo link for ${project.key} (${project.repoUrl || 'cleared'})`,
    });
    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'repo_updated', projectId: project._id }, req.user.workspaceId);

    return res.json({ project });
  } catch (err) {
    next(err);
  }
});

// GET /api/workspace/repos/pulse?repoUrl=...
router.get('/repos/pulse', requireAuth, async (req, res, next) => {
  try {
    const repoUrl = String(req.query.repoUrl || '').trim();
    if (!repoUrl) {
      return res.status(400).json({ error: 'repoUrl query parameter is required' });
    }
    const pulse = await fetchGitHubPulse(repoUrl);
    return res.json({ pulse });
  } catch (err) {
    next(err);
  }
});

// POST /api/workspace/standups
router.post('/standups', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      yesterday: z.string().min(2).max(1000),
      today: z.string().min(2).max(1000),
      blockers: z.string().max(1000).optional(),
      mood: z.enum(['energized', 'steady', 'stretched', 'blocked']).optional(),
      linkedTaskIds: z.array(z.string()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid standup payload' });
    }

    const dateKey = new Date().toISOString().slice(0, 10);
    const standup = await StandupUpdate.create({
      workspaceId: req.user.workspaceId || null,
      userId: req.user._id,
      dateKey,
      yesterday: parsed.data.yesterday,
      today: parsed.data.today,
      blockers: parsed.data.blockers || 'None',
      mood: parsed.data.mood || 'steady',
      linkedTaskIds: parsed.data.linkedTaskIds || [],
    });

    const populated = await StandupUpdate.findById(standup._id)
      .populate('userId', 'name role title department avatarColor')
      .populate('linkedTaskIds', 'issueKey title status')
      .lean();

    await recordActivity({
      actor: req.user,
      action: 'standup_posted',
      summary: `submitted daily standup (${parsed.data.mood || 'steady'})`,
    });

    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('standup:new', populated, req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'standup_posted' }, req.user.workspaceId);

    return res.status(201).json({ standup: populated });
  } catch (err) {
    next(err);
  }
});

// GET /api/workspace/activities
router.get('/activities', requireAuth, async (req, res, next) => {
  try {
    const activities = await ActivityLog.find(getWorkspaceFilter(req.user))
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();
    return res.json({ activities });
  } catch (err) {
    next(err);
  }
});

// GET /api/workspace/directory — Paginated searchable directory for 100+ user teams
router.get('/directory', requireAuth, async (req, res, next) => {
  try {
    const wsFilter = getWorkspaceFilter(req.user);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const search = String(req.query.search || '').trim();
    const department = String(req.query.department || 'all');
    const role = String(req.query.role || 'all');

    const filter = { ...wsFilter };
    if (department !== 'all') filter.department = department;
    if (role !== 'all') filter.role = role;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { skills: { $regex: search, $options: 'i' } },
      ];
    }

    const [members, total, totalWorkspaceMembers, workspace] = await Promise.all([
      User.find(filter)
        .select('name email role title department avatarColor skills capacityHoursPerWeek presenceStatus currentNote lastHeartbeatAt')
        .sort({ role: -1, name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      User.countDocuments(wsFilter),
      req.user.workspaceId ? Workspace.findById(req.user.workspaceId).lean() : null,
    ]);

    return res.json({
      members,
      workspace: workspace ? { ...workspace, memberCount: totalWorkspaceMembers } : null,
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

// PATCH /api/workspace/members/:id — Team Lead updates member role/department/capacity
router.patch('/members/:id', requireAuth, requireRole('team_lead'), async (req, res, next) => {
  try {
    const schema = z.object({
      role: z.enum(['team_lead', 'engineer', 'qa', 'devops']).optional(),
      department: z.enum(['Platform', 'Frontend', 'Backend', 'DevOps', 'QA', 'Security']).optional(),
      capacityHoursPerWeek: z.number().int().min(5).max(80).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid member update' });
    }

    const updated = await User.findOneAndUpdate(
      { _id: req.params.id, ...getWorkspaceFilter(req.user) },
      parsed.data,
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ error: 'Workspace member not found' });
    }

    await recordActivity({
      actor: req.user,
      action: 'member_updated',
      summary: `updated ${updated.name}'s role/squad (${updated.role} · ${updated.department})`,
    });
    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'member_updated' }, req.user.workspaceId);

    return res.json({ member: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/workspace/regenerate-invite — Rotate workspace invite code (Team Lead)
router.post('/regenerate-invite', requireAuth, requireRole('team_lead'), async (req, res, next) => {
  try {
    if (!req.user.workspaceId) {
      return res.status(400).json({ error: 'User is not linked to a workspace' });
    }
    const nextCode = generateInviteCode();
    const workspace = await Workspace.findByIdAndUpdate(
      req.user.workspaceId,
      { inviteCode: nextCode },
      { new: true }
    ).lean();
    invalidateWorkspaceCache(req.user.workspaceId);
    return res.json({ workspace });
  } catch (err) {
    next(err);
  }
});

// POST /api/workspace/simulate-scale — Populate up to 100 realistic engineers for scale verification
router.post('/simulate-scale', requireAuth, requireRole('team_lead'), async (req, res, next) => {
  try {
    const wsFilter = getWorkspaceFilter(req.user);
    const targetCount = Math.min(100, Math.max(10, Number(req.body?.targetUsers) || 100));
    const currentCount = await User.countDocuments(wsFilter);

    if (currentCount >= targetCount) {
      return res.json({
        createdUsers: 0,
        createdTasks: 0,
        totalUsers: currentCount,
        message: `Workspace already has ${currentCount} active members`,
      });
    }

    const toCreate = targetCount - currentCount;
    const tamilFirst = [
      'Aadhavan', 'Bharathi', 'Chezhian', 'Dharani', 'Ezhil', 'Gowtham', 'Harini',
      'Iniyan', 'Janani', 'Karthikeyan', 'Lavanya', 'Madhavan', 'Nandhini', 'Oviya',
      'Pugazh', 'Raghavan', 'Subiksha', 'Tamilarasan', 'Udhaya', 'Vaishnavi',
    ];
    const tamilLast = ['Sundar', 'Natarajan', 'Rajan', 'Murugan', 'Selvam', 'Krishnan', 'Pandi', 'Maran'];
    const depts = ['Backend', 'Frontend', 'Platform', 'DevOps', 'QA', 'Security'];
    const roles = ['engineer', 'engineer', 'engineer', 'qa', 'devops'];
    const presences = ['deep_focus', 'active', 'in_review', 'idle', 'active'];
    const colors = ['#007AFF', '#34C759', '#5856D6', '#FF9500', '#AF52DE', '#00C7BE'];
    const skillPools = {
      Backend: ['Node.js', 'MongoDB', 'Redis', 'Express'],
      Frontend: ['React 19', 'TypeScript', 'Tailwind', 'Framer Motion'],
      Platform: ['System Design', 'Kafka', 'gRPC', 'Go'],
      DevOps: ['Kubernetes', 'Docker', 'Terraform', 'AWS'],
      QA: ['Playwright', 'Vitest', 'k6', 'CI/CD'],
      Security: ['JWT', 'OAuth2', 'RBAC', 'AppSec'],
    };

    const sharedHash = await bcrypt.hash('TaskFlow@2026', 6);
    const batchSuffix = Date.now().toString(36).slice(-4);
    const bulkUsers = [];

    for (let i = 0; i < toCreate; i++) {
      const idx = currentCount + i + 1;
      const fn = tamilFirst[i % tamilFirst.length];
      const ln = tamilLast[(i * 3) % tamilLast.length];
      const dept = depts[i % depts.length];
      const role = roles[i % roles.length];
      bulkUsers.push({
        workspaceId: req.user.workspaceId || null,
        name: `${fn} ${ln} ${idx}`,
        email: `eng${idx}.${batchSuffix}@scale.taskflow.dev`,
        passwordHash: sharedHash,
        role,
        title: `${dept} Engineer`,
        department: dept,
        avatarColor: colors[i % colors.length],
        skills: skillPools[dept],
        capacityHoursPerWeek: 40,
        presenceStatus: presences[i % presences.length],
        currentNote: `Squad ${dept} sprint execution`,
        lastHeartbeatAt: new Date(),
      });
    }

    const insertedUsers = await User.insertMany(bulkUsers, { ordered: false });

    // Seed up to 36 additional distributed sprint tickets so analytics & risk radar scale realistically
    let createdTasks = 0;
    const projects = await Project.find({ ...wsFilter, status: 'active' }).lean();
    const activeSprint = await Sprint.findOne({ ...wsFilter, status: 'active' }).lean();
    if (projects.length > 0 && insertedUsers.length > 0) {
      const existingTasks = await Task.find(wsFilter).select('issueKey').lean();
      let maxNum = 200;
      for (const t of existingTasks) {
        const n = parseInt(String(t.issueKey).split('-')[1], 10);
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }

      const taskStatuses = ['todo', 'in_progress', 'in_review', 'done', 'done'];
      const taskPriorities = ['high', 'medium', 'medium', 'urgent', 'low'];
      const taskCats = ['feature', 'bug', 'tech_debt', 'infra', 'security'];
      const titles = [
        'Optimize connection pool telemetry batching',
        'Add index hint validation on sprint queries',
        'Upgrade React virtualization for 100+ roster',
        'Harden webhook HMAC replay guard',
        'Add Redis caching on analytics summary',
        'Automate k6 100-user load threshold test',
      ];
      const bulkTasks = [];
      for (let j = 0; j < Math.min(36, insertedUsers.length); j++) {
        const proj = projects[j % projects.length];
        const assignee = insertedUsers[j];
        const num = maxNum + j + 1;
        bulkTasks.push({
          workspaceId: req.user.workspaceId || null,
          issueKey: `${proj.key}-${num}`,
          title: `${titles[j % titles.length]} (#${num})`,
          description: 'Generated multi-squad workload item for 100-user concurrency benchmark.',
          projectId: proj._id,
          sprintId: activeSprint?._id || null,
          assigneeId: assignee._id,
          reporterId: req.user._id,
          status: taskStatuses[j % taskStatuses.length],
          priority: taskPriorities[j % taskPriorities.length],
          category: taskCats[j % taskCats.length],
          storyPoints: [2, 3, 5][j % 3],
          estimatedMinutes: 180,
          loggedMinutes: j % 5 === 3 ? 160 : 45,
          tags: ['scale-100', assignee.department.toLowerCase()],
        });
      }
      if (bulkTasks.length > 0) {
        const insertedTasks = await Task.insertMany(bulkTasks, { ordered: false });
        createdTasks = insertedTasks.length;
      }
    }

    await recordActivity({
      actor: req.user,
      action: 'workspace_scale_seeded',
      summary: `provisioned ${insertedUsers.length} simulated engineers (total ${currentCount + insertedUsers.length} seats)`,
    });
    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'scale_simulated' }, req.user.workspaceId);

    return res.status(201).json({
      createdUsers: insertedUsers.length,
      createdTasks,
      totalUsers: currentCount + insertedUsers.length,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/workspace/simulate-scale — Remove simulated @scale.taskflow.dev benchmark data
router.delete('/simulate-scale', requireAuth, requireRole('team_lead'), async (req, res, next) => {
  try {
    const wsFilter = getWorkspaceFilter(req.user);
    const scaleUsers = await User.find({ ...wsFilter, email: /@scale\.taskflow\.dev$/i }).select('_id').lean();
    const scaleIds = scaleUsers.map((u) => u._id);

    const [delTasks, delUsers] = await Promise.all([
      Task.deleteMany({ ...wsFilter, tags: 'scale-100' }),
      scaleIds.length > 0 ? User.deleteMany({ _id: { $in: scaleIds } }) : { deletedCount: 0 },
    ]);

    const totalUsers = await User.countDocuments(wsFilter);
    invalidateWorkspaceCache(req.user.workspaceId);
    emitRealtime('monitor:update', { reason: 'scale_reset' }, req.user.workspaceId);

    return res.json({
      removedUsers: delUsers.deletedCount || 0,
      removedTasks: delTasks.deletedCount || 0,
      totalUsers,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
