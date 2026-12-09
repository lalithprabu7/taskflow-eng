import express from 'express';
import { z } from 'zod';
import { Project, Sprint, StandupUpdate, ActivityLog, User } from '../models/index.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { emitRealtime, recordActivity } from '../utils/realtime.js';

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

// GET /api/workspace/bootstrap — Initial projects, sprints, team members, standups & activities
router.get('/bootstrap', requireAuth, async (_req, res, next) => {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);

    const [projects, sprints, users, standups, activities] = await Promise.all([
      Project.find({ status: 'active' }).populate('leadId', 'name email role').lean(),
      Sprint.find({}).sort({ startDate: -1 }).lean(),
      User.find({})
        .select('name email role title department avatarColor skills capacityHoursPerWeek presenceStatus currentNote')
        .sort({ role: -1, name: 1 })
        .lean(),
      StandupUpdate.find({})
        .populate('userId', 'name role title department avatarColor')
        .populate('linkedTaskIds', 'issueKey title status')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      ActivityLog.find({}).sort({ createdAt: -1 }).limit(40).lean(),
    ]);

    return res.json({
      todayKey,
      projects,
      sprints,
      users,
      standups,
      activities,
    });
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

    const allUsers = await User.find({}).select('_id');
    const project = await Project.create({
      ...parsed.data,
      key: parsed.data.key.toUpperCase(),
      leadId: req.user._id,
      members: allUsers.map((u) => u._id),
    });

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

    const existingByUrl = await Project.findOne({ repoUrl: cleanUrl });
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
    const allUsers = await User.find({}).select('_id');
    const project = await Project.create({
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
    emitRealtime('monitor:update', { reason: 'repo_tracked', projectId: project._id });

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
    emitRealtime('monitor:update', { reason: 'repo_updated', projectId: project._id });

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

    emitRealtime('standup:new', populated);
    emitRealtime('monitor:update', { reason: 'standup_posted' });

    return res.status(201).json({ standup: populated });
  } catch (err) {
    next(err);
  }
});

// GET /api/workspace/activities
router.get('/activities', requireAuth, async (_req, res, next) => {
  try {
    const activities = await ActivityLog.find({}).sort({ createdAt: -1 }).limit(60).lean();
    return res.json({ activities });
  } catch (err) {
    next(err);
  }
});

export default router;
