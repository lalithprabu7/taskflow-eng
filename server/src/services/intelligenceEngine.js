const CATEGORY_KEYWORDS = [
  {
    category: 'security',
    department: 'Security',
    branchPrefix: 'sec',
    keywords: ['auth', 'jwt', 'token', 'oauth', 'rbac', 'xss', 'csrf', 'sql', 'encrypt', 'password', 'session', 'permission', 'security', 'vulnerability', 'secret'],
  },
  {
    category: 'bug',
    department: 'Backend',
    branchPrefix: 'fix',
    keywords: ['fix', 'bug', 'error', 'crash', '500', '401', '404', 'fail', 'broken', 'race condition', 'leak', 'timeout', 'regression', 'NullPointer', 'undefined'],
  },
  {
    category: 'infra',
    department: 'DevOps',
    branchPrefix: 'infra',
    keywords: ['docker', 'kubernetes', 'k8s', 'ci', 'cd', 'pipeline', 'deploy', 'vercel', 'render', 'redis', 'cache', 'nginx', 'ssl', 'terraform', 'aws', 'monitoring', 'alert'],
  },
  {
    category: 'tech_debt',
    department: 'Platform',
    branchPrefix: 'chore',
    keywords: ['refactor', 'cleanup', 'migrate', 'upgrade', 'optimize', 'index', 'schema', 'lint', 'type', 'test', 'coverage', 'deprecate', 'Tech Debt'],
  },
];

const DEPT_KEYWORDS = [
  { department: 'Security', keywords: ['jwt', 'auth', 'rbac', 'bcrypt', 'csrf', 'token', 'oauth', '401', 'permission', 'rotation'] },
  { department: 'Backend', keywords: ['api', 'express', 'node', 'mongo', 'mongoose', 'endpoint', 'webhook', 'socket', 'query', 'pagination', 'rate limit', 'cron', 'redis', 'cache'] },
  { department: 'DevOps', keywords: ['docker', 'deploy', 'ci', 'github actions', 'vercel', 'render', 'nginx', 'cluster', 'tls', 'kubernetes', 'cloudflare'] },
  { department: 'Frontend', keywords: ['ui', 'ux', 'react', 'css', 'tailwind', 'modal', 'kanban', 'board', 'responsive', 'mobile', 'safari', 'button', 'animation', 'chart', 'figma'] },
  { department: 'QA', keywords: ['test', 'e2e', 'playwright', 'cypress', 'qa', 'regression', 'verify', 'assert', 'coverage', 'load test'] },
  { department: 'Platform', keywords: ['sdk', 'architecture', 'telemetry', 'schema', 'queue', 'worker', 'event'] },
];

const PRIORITY_WEIGHT = { urgent: 4, high: 3, medium: 2, low: 1 };

function safeStr(val) {
  return typeof val === 'string' ? val.trim() : '';
}

function getTaskProjectId(task) {
  if (!task?.projectId) return '';
  return typeof task.projectId === 'string'
    ? task.projectId
    : task.projectId._id?.toString() || '';
}

function getTaskAssigneeId(task) {
  if (!task?.assigneeId) return '';
  return typeof task.assigneeId === 'string'
    ? task.assigneeId
    : task.assigneeId._id?.toString() || '';
}

export function inferCategoryFromText(text) {
  const lower = safeStr(text).toLowerCase();
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      return { category: rule.category, branchPrefix: rule.branchPrefix };
    }
  }
  return { category: 'feature', branchPrefix: 'feat' };
}

export function inferDepartmentFromText(text) {
  const lower = safeStr(text).toLowerCase();
  let bestDept = 'Backend';
  let bestHits = 0;
  for (const entry of DEPT_KEYWORDS) {
    const hits = entry.keywords.filter((kw) => lower.includes(kw)).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestDept = entry.department;
    }
  }
  return bestDept;
}

export function inferPriorityFromText(text) {
  const lower = safeStr(text).toLowerCase();
  if (/(urgent|p0|critical|outage|prod down|production|security|blocker|immediately|asap|crash)/.test(lower)) {
    return 'urgent';
  }
  if (/(high|p1|important|race|401|500|timeout|slow|performance|fail|ci)/.test(lower)) {
    return 'high';
  }
  if (/(minor|typo|low|p3|polish|nice to have|cleanup)/.test(lower)) {
    return 'low';
  }
  return 'medium';
}

export function scoreEngineerFit({ user, targetText, targetDept, workloadMap }) {
  const uid = user._id.toString();
  const load = workloadMap.get(uid) || { activePoints: 0, assignedHours: 0, activeTasks: 0 };
  const capacity = user.capacityHoursPerWeek || 40;
  const utilPct = Math.round((load.assignedHours / capacity) * 100);

  let score = 50;
  const reasons = [];

  if (user.department === targetDept) {
    score += 22;
    reasons.push(`${user.department} specialist`);
  }

  const lowerText = safeStr(targetText).toLowerCase();
  const skills = Array.isArray(user.skills) ? user.skills : [];
  const matchedSkills = skills.filter((sk) => lowerText.includes(sk.toLowerCase()));
  if (matchedSkills.length > 0) {
    score += Math.min(24, matchedSkills.length * 10);
    reasons.push(`Matches ${matchedSkills.slice(0, 2).join(', ')}`);
  }

  if (utilPct < 55) {
    score += 18;
    reasons.push(`${100 - utilPct}% spare capacity`);
  } else if (utilPct <= 85) {
    score += 8;
    reasons.push(`${utilPct}% healthy load`);
  } else {
    score -= 22;
    reasons.push(`High load (${utilPct}%)`);
  }

  if (user.presenceStatus === 'idle' || user.presenceStatus === 'active') {
    score += 12;
    reasons.push(user.presenceStatus === 'idle' ? 'Currently idle/ready' : 'Online now');
  } else if (user.presenceStatus === 'deep_focus') {
    score -= 5;
  } else if (user.presenceStatus === 'blocked') {
    score -= 18;
    reasons.push('Currently blocked');
  } else if (user.presenceStatus === 'offline') {
    score -= 15;
  }

  if (user.role === 'team_lead' && !lowerText.includes('architecture') && !lowerText.includes('escalat')) {
    score -= 8;
  }

  return {
    userId: uid,
    name: user.name,
    title: user.title,
    department: user.department,
    avatarColor: user.avatarColor,
    presenceStatus: user.presenceStatus,
    utilizationPct: utilPct,
    fitScore: Math.max(5, Math.min(99, score)),
    reason: reasons.slice(0, 3).join(' · ') || `${user.department} team`,
  };
}

export function buildSprintBrief({ tasks = [], users = [], sprint = null, standups = [], now = new Date() }) {
  const workloadMap = new Map();
  for (const t of tasks) {
    const uid = getTaskAssigneeId(t);
    if (!uid) continue;
    const curr = workloadMap.get(uid) || { activePoints: 0, assignedHours: 0, activeTasks: 0, doneTasks: 0 };
    if (t.status !== 'done') {
      curr.activeTasks += 1;
      curr.activePoints += t.storyPoints || 0;
      curr.assignedHours += (t.estimatedMinutes || 0) / 60;
    } else {
      curr.doneTasks += 1;
    }
    workloadMap.set(uid, curr);
  }

  const totalPoints = tasks.reduce((s, t) => s + (t.storyPoints || 0), 0);
  const completedPoints = tasks.filter((t) => t.status === 'done').reduce((s, t) => s + (t.storyPoints || 0), 0);
  const completionPct = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

  const blockedTasks = tasks.filter((t) => t.isBlocked && t.status !== 'done');
  const ciFailingTasks = tasks.filter((t) => t.prStatus === 'ci_failing' && t.status !== 'done');
  const unassignedUrgentTasks = tasks.filter(
    (t) => !getTaskAssigneeId(t) && ['urgent', 'high'].includes(t.priority) && t.status !== 'done'
  );

  // Score open tasks for delivery risk
  const atRiskTasks = [];
  for (const t of tasks) {
    if (t.status === 'done') continue;
    let riskScore = 0;
    const reasons = [];

    if (t.isBlocked || t.status === 'blocked') {
      const blockedHrs = t.blockedAt
        ? Math.max(1, Math.round((now.getTime() - new Date(t.blockedAt).getTime()) / 3600000))
        : 2;
      riskScore += 45 + Math.min(20, blockedHrs * 2);
      reasons.push(`Blocked (${blockedHrs}h)${t.blockerReason ? `: ${t.blockerReason.slice(0, 65)}` : ''}`);
    }

    if (t.prStatus === 'ci_failing') {
      riskScore += 32;
      reasons.push('CI checks failing on PR');
    }

    if (!getTaskAssigneeId(t)) {
      riskScore += t.priority === 'urgent' ? 28 : 16;
      reasons.push('Unassigned ticket');
    }

    if (t.priority === 'urgent') {
      riskScore += 18;
      reasons.push('Urgent priority');
    } else if (t.priority === 'high') {
      riskScore += 10;
    }

    if (t.estimatedMinutes > 0 && t.loggedMinutes > t.estimatedMinutes * 1.15) {
      riskScore += 15;
      reasons.push(`Time overrun (${t.loggedMinutes}m / ${t.estimatedMinutes}m est)`);
    }

    if (riskScore >= 25) {
      const targetDept = inferDepartmentFromText(`${t.title} ${t.description || ''} ${t.category || ''}`);
      const rankedCandidates = users
        .map((u) =>
          scoreEngineerFit({
            user: u,
            targetText: `${t.title} ${t.description || ''} ${(t.tags || []).join(' ')}`,
            targetDept,
            workloadMap,
          })
        )
        .sort((a, b) => b.fitScore - a.fitScore);

      const currentAssigneeId = getTaskAssigneeId(t);
      const bestAlt = rankedCandidates.find((c) => c.userId !== currentAssigneeId) || rankedCandidates[0] || null;

      let recommendedAction = 'Assign best-fit available engineer and start focus session';
      if (t.isBlocked) {
        recommendedAction = bestAlt
          ? `Escalate in TL cockpit & pair ${bestAlt.name.split(' ')[0]} to unblock`
          : 'Escalate dependency with Team Lead';
      } else if (t.prStatus === 'ci_failing') {
        recommendedAction = 'Trigger CI log inspection & fast-track hotfix verification';
      } else if (!currentAssigneeId && bestAlt) {
        recommendedAction = `Auto-assign to ${bestAlt.name} (${bestAlt.fitScore}% fit)`;
      }

      atRiskTasks.push({
        taskId: t._id.toString(),
        issueKey: t.issueKey,
        title: t.title,
        status: t.status,
        priority: t.priority,
        category: t.category,
        assignee: t.assigneeId && typeof t.assigneeId === 'object' ? t.assigneeId : null,
        riskScore: Math.min(99, riskScore),
        riskLevel: riskScore >= 65 ? 'critical' : riskScore >= 40 ? 'high' : 'moderate',
        reasons,
        recommendedAction,
        bestFitAssignee: bestAlt,
      });
    }
  }

  atRiskTasks.sort((a, b) => b.riskScore - a.riskScore || PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);

  // Squad capacity balance & rebalance recommendations
  const squadBalance = users.map((u) => {
    const uid = u._id.toString();
    const load = workloadMap.get(uid) || { activePoints: 0, assignedHours: 0, activeTasks: 0, doneTasks: 0 };
    const cap = u.capacityHoursPerWeek || 40;
    const utilizationPct = Math.round((load.assignedHours / cap) * 100);
    return {
      userId: uid,
      name: u.name,
      role: u.role,
      title: u.title,
      department: u.department,
      avatarColor: u.avatarColor,
      presenceStatus: u.presenceStatus,
      skills: u.skills || [],
      activeTasks: load.activeTasks,
      doneTasks: load.doneTasks,
      activePoints: load.activePoints,
      assignedHours: Number(load.assignedHours.toFixed(1)),
      capacityHours: cap,
      utilizationPct,
      band: utilizationPct > 90 ? 'overloaded' : utilizationPct >= 55 ? 'optimal' : 'available',
    };
  });

  const overloaded = squadBalance.filter((s) => s.utilizationPct > 85);
  const available = [...squadBalance]
    .filter((s) => s.utilizationPct < 65 && s.presenceStatus !== 'blocked' && s.presenceStatus !== 'offline')
    .sort((a, b) => a.utilizationPct - b.utilizationPct);

  const rebalanceSuggestions = [];
  for (const ov of overloaded) {
    const candidateTicket = tasks.find(
      (t) =>
        getTaskAssigneeId(t) === ov.userId &&
        ['todo', 'backlog'].includes(t.status) &&
        !t.isBlocked
    );
    if (candidateTicket && available[0]) {
      rebalanceSuggestions.push({
        taskId: candidateTicket._id.toString(),
        issueKey: candidateTicket.issueKey,
        taskTitle: candidateTicket.title,
        fromUser: { userId: ov.userId, name: ov.name, utilizationPct: ov.utilizationPct },
        toUser: { userId: available[0].userId, name: available[0].name, utilizationPct: available[0].utilizationPct },
        rationale: `${ov.name.split(' ')[0]} is at ${ov.utilizationPct}% load; ${available[0].name.split(' ')[0]} has ${100 - available[0].utilizationPct}% capacity`,
      });
    }
  }

  // Forecast health score
  const blockerPenalty = blockedTasks.length * 11;
  const ciPenalty = ciFailingTasks.length * 9;
  const unassignedPenalty = unassignedUrgentTasks.length * 7;
  const healthScore = Math.max(25, Math.min(99, 92 - blockerPenalty - ciPenalty - unassignedPenalty + Math.round(completionPct * 0.08)));

  let forecastStatus = 'on_track';
  if (healthScore < 58 || blockedTasks.length >= 3) forecastStatus = 'critical';
  else if (healthScore < 78 || blockedTasks.length >= 1 || ciFailingTasks.length >= 1) forecastStatus = 'at_risk';

  const projectedCompletionPct = Math.min(
    100,
    Math.max(completionPct, Math.round(completionPct + (100 - completionPct) * (healthScore / 120)))
  );

  const blockerDragHours = Number(
    (blockedTasks.reduce((s, t) => s + (t.estimatedMinutes || 180), 0) / 60).toFixed(1)
  );

  const headline =
    forecastStatus === 'on_track'
      ? `${sprint?.name || 'Active Cycle'} is pacing cleanly toward ${projectedCompletionPct}% delivery.`
      : forecastStatus === 'at_risk'
      ? `${atRiskTasks.length} engineering risk${atRiskTasks.length === 1 ? '' : 's'} detected — unblocking unlocks ${blockerDragHours}h capacity.`
      : `Critical delivery drag: ${blockedTasks.length} blockers and ${ciFailingTasks.length} CI failure(s) need TL intervention.`;

  const doneRecent = tasks.filter((t) => t.status === 'done').slice(0, 4);
  const inReviewList = tasks.filter((t) => t.status === 'in_review').slice(0, 4);
  const moodCounts = standups.reduce((acc, st) => {
    acc[st.mood] = (acc[st.mood] || 0) + 1;
    return acc;
  }, {});

  const executiveDigestMarkdown = [
    `# TaskFlow Daily Engineering Brief — ${sprint?.name || 'Sprint Cycle'}`,
    `**Forecast:** ${forecastStatus.replace('_', ' ').toUpperCase()} · **Health:** ${healthScore}/100 · **Shipped:** ${completedPoints}/${totalPoints} pts (${completionPct}%)`,
    ``,
    `## Shipped & Ready in Review`,
    ...(doneRecent.length > 0
      ? doneRecent.map((t) => `- [DONE] ${t.issueKey}: ${t.title}`)
      : ['- No tickets closed yet this cycle.']),
    ...inReviewList.map((t) => `- [IN REVIEW] ${t.issueKey}: ${t.title} (${t.prStatus || 'open'})`),
    ``,
    `## Top Risks & Escalations (${atRiskTasks.length})`,
    ...(atRiskTasks.length > 0
      ? atRiskTasks.slice(0, 4).map((r) => `- **${r.issueKey}** (${r.riskLevel.toUpperCase()}): ${r.reasons[0]} -> *${r.recommendedAction}*`)
      : ['- Zero blockers or CI failures active.']),
    ``,
    `## Squad Pulse (${users.filter((u) => ['deep_focus', 'active', 'in_review'].includes(u.presenceStatus)).length}/${users.length} active)`,
    `- Standup sentiment: ${moodCounts.energized || 0} energized, ${moodCounts.steady || 0} steady, ${moodCounts.stretched || 0} stretched, ${moodCounts.blocked || 0} blocked`,
  ].join('\n');

  return {
    generatedAt: now.toISOString(),
    forecast: {
      status: forecastStatus,
      healthScore,
      completionPct,
      projectedCompletionPct,
      completedPoints,
      totalPoints,
      blockerCount: blockedTasks.length,
      ciFailingCount: ciFailingTasks.length,
      unassignedUrgentCount: unassignedUrgentTasks.length,
      blockerDragHours,
      headline,
    },
    atRiskTasks: atRiskTasks.slice(0, 6),
    rebalanceSuggestions,
    squadBalance,
    executiveDigestMarkdown,
  };
}

function deterministicTicketArchitect({ prompt, projects = [], users = [], tasks = [] }) {
  const cleanPrompt = safeStr(prompt);
  const { category, branchPrefix } = inferCategoryFromText(cleanPrompt);
  const priority = inferPriorityFromText(cleanPrompt);
  const targetDept = inferDepartmentFromText(cleanPrompt);

  // Build crisp capitalized title <= 90 chars
  const firstSentence = cleanPrompt.split(/[.!?\n]/)[0].trim();
  const title =
    firstSentence.length > 8
      ? firstSentence.charAt(0).toUpperCase() + firstSentence.slice(1, 88)
      : `Implement ${cleanPrompt.slice(0, 60)}`;

  // Complexity estimation from keywords & word count
  const wordCount = cleanPrompt.split(/\s+/).length;
  const complexCue = /(migration|architecture|oauth|race condition|distributed|socket|encrypt|load test|pipeline|rbac)/.test(
    cleanPrompt.toLowerCase()
  );
  const storyPoints = priority === 'urgent' || complexCue ? 5 : wordCount > 16 ? 5 : wordCount > 8 ? 3 : 2;
  const estimatedMinutes = storyPoints * 90;

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const gitBranch = `${branchPrefix}/${slug || 'engineering-task'}`;

  // Score and match best project stream using token overlap
  const promptTokens = cleanPrompt.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  let matchedProject = projects[0] || null;
  let bestProjScore = -1;
  for (const p of projects) {
    const pText = `${p.key} ${p.name} ${p.description || ''}`.toLowerCase();
    let score = 0;
    if (cleanPrompt.toLowerCase().includes(p.key.toLowerCase())) score += 10;
    for (const tok of promptTokens) {
      if (pText.includes(tok)) score += 3;
    }
    if ((targetDept === 'Security' || targetDept === 'Backend') && /(auth|api|core|gateway|backend)/.test(pText)) score += 5;
    if (targetDept === 'DevOps' && /(infra|cloud|observability|devops)/.test(pText)) score += 5;
    if (targetDept === 'Frontend' && /(ui|web|studio|frontend)/.test(pText)) score += 5;
    if (score > bestProjScore) {
      bestProjScore = score;
      matchedProject = p;
    }
  }

  // Build workload map for engineer recommendations
  const workloadMap = new Map();
  for (const t of tasks) {
    const uid = getTaskAssigneeId(t);
    if (!uid || t.status === 'done') continue;
    const curr = workloadMap.get(uid) || { activePoints: 0, assignedHours: 0, activeTasks: 0 };
    curr.activeTasks += 1;
    curr.activePoints += t.storyPoints || 0;
    curr.assignedHours += (t.estimatedMinutes || 0) / 60;
    workloadMap.set(uid, curr);
  }

  const recommendations = users
    .map((u) => scoreEngineerFit({ user: u, targetText: cleanPrompt, targetDept, workloadMap }))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 3);

  const subtasks =
    category === 'security'
      ? [
          { title: 'Reproduce edge case & audit token/permission boundaries', completed: false },
          { title: 'Implement fix with strict schema & RBAC guard', completed: false },
          { title: 'Add automated security/unit regression tests', completed: false },
          { title: 'Verify telemetry logs & peer review sign-off', completed: false },
        ]
      : category === 'bug'
      ? [
          { title: 'Write failing test reproducing reported failure', completed: false },
          { title: 'Patch root cause cleanly with defensive error handling', completed: false },
          { title: 'Verify staging smoke tests & CI green checks', completed: false },
        ]
      : category === 'infra'
      ? [
          { title: 'Configure service manifest / environment parameters', completed: false },
          { title: 'Run dry-run deploy & health check verification', completed: false },
          { title: 'Add latency/error alerting threshold', completed: false },
        ]
      : [
          { title: 'Define API/data contract and edge cases', completed: false },
          { title: 'Build responsive UI / backend implementation', completed: false },
          { title: 'Add tests and validate against acceptance criteria', completed: false },
        ];

  const description = [
    `Problem / Scope: ${cleanPrompt}`,
    ``,
    `Acceptance Criteria:`,
    `- Domain Owner: ${targetDept} Squad`,
    `- End-to-end validation with zero regressions in CI`,
    `- Telemetry & audit logging verified prior to merge`,
  ].join('\n');

  return {
    source: 'heuristic_engine',
    draft: {
      title,
      description,
      category,
      priority,
      storyPoints,
      estimatedMinutes,
      gitBranch,
      projectId: matchedProject?._id?.toString() || '',
      projectKey: matchedProject?.key || '',
      assigneeId: recommendations[0]?.userId || '',
      subtasks,
    },
    targetDepartment: targetDept,
    recommendedAssignees: recommendations,
  };
}

export async function architectTicketWithAI({ prompt, projects = [], users = [], tasks = [] }) {
  const baseline = deterministicTicketArchitect({ prompt, projects, users, tasks });

  // Optional live Gemini enhancement when GEMINI_API_KEY is provisioned
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return baseline;
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Convert this engineering note into compact strict JSON with keys: title (string <= 80 chars), description (string), category (feature|bug|tech_debt|infra|security), priority (urgent|high|medium|low), storyPoints (1|2|3|5|8), estimatedMinutes (integer multiple of 30), subtasks (array of 3 short strings). Note: ${prompt}`,
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      }
    );

    if (!res.ok) return baseline;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return baseline;

    const ai = JSON.parse(rawText);
    const validCategories = ['feature', 'bug', 'tech_debt', 'infra', 'security'];
    const validPriorities = ['urgent', 'high', 'medium', 'low'];

    return {
      ...baseline,
      source: 'gemini_2.0_flash',
      draft: {
        ...baseline.draft,
        title: safeStr(ai.title).slice(0, 120) || baseline.draft.title,
        description: safeStr(ai.description) || baseline.draft.description,
        category: validCategories.includes(ai.category) ? ai.category : baseline.draft.category,
        priority: validPriorities.includes(ai.priority) ? ai.priority : baseline.draft.priority,
        storyPoints: [1, 2, 3, 5, 8, 13].includes(Number(ai.storyPoints)) ? Number(ai.storyPoints) : baseline.draft.storyPoints,
        estimatedMinutes:
          Number(ai.estimatedMinutes) >= 30 ? Math.min(1440, Number(ai.estimatedMinutes)) : baseline.draft.estimatedMinutes,
        subtasks:
          Array.isArray(ai.subtasks) && ai.subtasks.length > 0
            ? ai.subtasks.slice(0, 5).map((s) => ({ title: String(s), completed: false }))
            : baseline.draft.subtasks,
      },
    };
  } catch {
    return baseline;
  }
}

export function buildBlockerTriage({ task, users = [], tasks = [] }) {
  const workloadMap = new Map();
  for (const t of tasks) {
    const uid = getTaskAssigneeId(t);
    if (!uid || t.status === 'done') continue;
    const curr = workloadMap.get(uid) || { activePoints: 0, assignedHours: 0, activeTasks: 0 };
    curr.activeTasks += 1;
    curr.activePoints += t.storyPoints || 0;
    curr.assignedHours += (t.estimatedMinutes || 0) / 60;
    workloadMap.set(uid, curr);
  }

  const text = `${task.title} ${task.blockerReason || ''} ${task.description || ''}`;
  const targetDept = inferDepartmentFromText(text);
  const currentOwnerId = getTaskAssigneeId(task);

  const helpers = users
    .filter((u) => u._id.toString() !== currentOwnerId)
    .map((u) => scoreEngineerFit({ user: u, targetText: text, targetDept, workloadMap }))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 2);

  const steps = [
    task.prStatus === 'ci_failing'
      ? `Inspect CI failure logs on branch ${task.gitBranch || task.issueKey} before retrying checks`
      : `Isolate dependency on ${task.issueKey}: "${task.blockerReason || 'Confirm external API/approval prerequisite'}"`,
    helpers[0]
      ? `Start a 15-min pairing session with ${helpers[0].name} (${helpers[0].reason})`
      : 'Sync with Team Lead to re-scope or split blocking sub-task',
    'Once unblocked, resume Deep Focus timer to recover cycle velocity',
  ];

  const suggestedPingMessage = helpers[0]
    ? `Hi team — let's pair on ${task.issueKey} (${task.title}) with ${helpers[0].name.split(' ')[0]} to clear the blocker.`
    : `Checking in on ${task.issueKey}: what prerequisite do you need cleared in the next 15 mins?`;

  return {
    issueKey: task.issueKey,
    targetDepartment: targetDept,
    triageSteps: steps,
    suggestedPair: helpers,
    suggestedPingMessage,
  };
}
