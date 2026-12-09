import test from 'node:test';
import assert from 'node:assert/strict';

import {
  architectTicketWithAI,
  buildBlockerTriage,
  buildSprintBrief,
  inferCategoryFromText,
  inferDepartmentFromText,
  inferPriorityFromText,
} from '../src/services/intelligenceEngine.js';

const mockUsers = [
  {
    _id: 'u1',
    name: 'Elango V',
    role: 'team_lead',
    title: 'Engineering Team Lead',
    department: 'Platform',
    avatarColor: '#007AFF',
    skills: ['Architecture', 'Node.js', 'Redis'],
    capacityHoursPerWeek: 40,
    presenceStatus: 'active',
  },
  {
    _id: 'u2',
    name: 'Kayalvizhi S',
    role: 'engineer',
    title: 'Staff Security & Backend Engineer',
    department: 'Security',
    avatarColor: '#AF52DE',
    skills: ['JWT', 'OAuth', 'RBAC', 'Node.js'],
    capacityHoursPerWeek: 40,
    presenceStatus: 'idle',
  },
  {
    _id: 'u3',
    name: 'Kabilan R',
    role: 'engineer',
    title: 'Frontend Architect',
    department: 'Frontend',
    avatarColor: '#34C759',
    skills: ['React', 'Tailwind', 'TypeScript'],
    capacityHoursPerWeek: 40,
    presenceStatus: 'deep_focus',
  },
];

const mockProjects = [
  { _id: 'p1', key: 'CORE', name: 'Core Platform', description: 'API & Kanban systems' },
  { _id: 'p2', key: 'AUTH', name: 'Auth & Security', description: 'JWT OAuth RBAC guard' },
];

const mockTasks = [
  {
    _id: 't1',
    issueKey: 'AUTH-101',
    title: 'Fix JWT token rotation race condition on mobile Safari',
    description: '401 errors under concurrent refresh calls',
    projectId: 'p2',
    assigneeId: 'u3',
    status: 'blocked',
    priority: 'urgent',
    category: 'security',
    storyPoints: 5,
    estimatedMinutes: 300,
    loggedMinutes: 120,
    gitBranch: 'fix/auth-101-jwt-refresh',
    prStatus: 'ci_failing',
    isBlocked: true,
    blockerReason: 'Waiting for Redis lock schema approval',
    blockedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    tags: ['jwt', 'oauth'],
  },
  {
    _id: 't2',
    issueKey: 'CORE-102',
    title: 'Ship sprint burndown accessibility polish',
    projectId: 'p1',
    assigneeId: 'u3',
    status: 'done',
    priority: 'medium',
    category: 'feature',
    storyPoints: 3,
    estimatedMinutes: 180,
    loggedMinutes: 160,
    prStatus: 'merged',
    isBlocked: false,
  },
  {
    _id: 't3',
    issueKey: 'CORE-103',
    title: 'Unassigned critical Redis TLS timeout bug',
    projectId: 'p1',
    assigneeId: null,
    status: 'todo',
    priority: 'urgent',
    category: 'infra',
    storyPoints: 5,
    estimatedMinutes: 240,
    loggedMinutes: 0,
    prStatus: 'none',
    isBlocked: false,
  },
];

test('inference helpers detect security, bug, priority, and squad department accurately', () => {
  assert.equal(inferCategoryFromText('Fix JWT RBAC session leak').category, 'security');
  assert.equal(inferCategoryFromText('Fix crash 500 timeout on login').category, 'bug');
  assert.equal(inferPriorityFromText('URGENT production outage in auth').toString(), 'urgent');
  assert.equal(inferDepartmentFromText('Build React Kanban modal responsive UI'), 'Frontend');
});

test('buildSprintBrief calculates forecast health, ranks at-risk tasks, and generates executive digest', () => {
  const brief = buildSprintBrief({
    tasks: mockTasks,
    users: mockUsers,
    sprint: { name: 'Cycle 24' },
    standups: [{ mood: 'energized' }, { mood: 'blocked' }],
  });

  assert.ok(['on_track', 'at_risk', 'critical'].includes(brief.forecast.status));
  assert.equal(brief.forecast.blockerCount, 1);
  assert.equal(brief.forecast.ciFailingCount, 1);
  assert.ok(brief.atRiskTasks.length >= 2);
  assert.equal(brief.atRiskTasks[0].issueKey, 'AUTH-101');
  assert.match(brief.executiveDigestMarkdown, /TaskFlow Daily Engineering Brief — Cycle 24/);
  assert.match(brief.executiveDigestMarkdown, /AUTH-101/);
});

test('architectTicketWithAI structures prompt into ticket draft with optimal assignee recommendation', async () => {
  const res = await architectTicketWithAI({
    prompt: 'Fix critical JWT OAuth refresh token RBAC permission bypass under high load',
    projects: mockProjects,
    users: mockUsers,
    tasks: mockTasks,
  });

  assert.equal(res.draft.category, 'security');
  assert.equal(res.draft.priority, 'urgent');
  assert.equal(res.draft.projectKey, 'AUTH');
  assert.ok(res.draft.gitBranch.startsWith('sec/'));
  assert.ok(res.draft.subtasks.length >= 3);
  assert.equal(res.recommendedAssignees[0].userId, 'u2');
});

test('buildBlockerTriage returns triage steps and non-owner pairing recommendation', () => {
  const triage = buildBlockerTriage({
    task: mockTasks[0],
    users: mockUsers,
    tasks: mockTasks,
  });

  assert.equal(triage.issueKey, 'AUTH-101');
  assert.equal(triage.triageSteps.length, 3);
  assert.ok(triage.suggestedPair.length > 0);
  assert.notEqual(triage.suggestedPair[0].userId, 'u3');
  assert.match(triage.suggestedPingMessage, /AUTH-101/);
});
