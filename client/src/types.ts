export type UserRole = 'team_lead' | 'engineer' | 'qa' | 'devops';
export type PresenceStatus = 'deep_focus' | 'active' | 'in_review' | 'blocked' | 'idle' | 'offline';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'blocked' | 'done';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskCategory = 'feature' | 'bug' | 'tech_debt' | 'infra' | 'security';
export type PrStatus = 'none' | 'draft' | 'open' | 'ci_failing' | 'ci_passing' | 'merged';

export interface TaskRef {
  _id: string;
  issueKey: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  gitBranch?: string;
  prStatus?: PrStatus;
  estimatedMinutes?: number;
  loggedMinutes?: number;
}

export interface Workspace {
  _id: string;
  name: string;
  slug: string;
  inviteCode: string;
  description?: string;
  plan: 'starter' | 'startup' | 'enterprise';
  maxSeats: number;
  memberCount?: number;
}

export interface DirectoryResponse {
  members: User[];
  workspace: Workspace | null;
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export interface User {
  _id: string;
  workspaceId?: string | null;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  avatarColor: string;
  skills: string[];
  permissions?: string[];
  capacityHoursPerWeek: number;
  presenceStatus: PresenceStatus;
  currentTask: TaskRef | null;
  activeSessionId: string | null;
  activeSessionStartedAt: string | null;
  currentNote: string;
  lastHeartbeatAt: string;
}

export interface Project {
  _id: string;
  key: string;
  name: string;
  description: string;
  color: string;
  repoUrl?: string;
  status: 'active' | 'archived';
}

export interface RepoPulse {
  provider: 'github' | 'custom';
  reachable: boolean;
  owner?: string;
  repo?: string;
  cleanUrl: string;
  reason?: string;
  stats: {
    fullName: string;
    description: string;
    stars: number;
    forks: number;
    openIssues: number;
    defaultBranch: string;
    language: string;
    updatedAt: string;
    ownerAvatar: string;
    isPrivate: boolean;
  } | null;
  commits: Array<{
    sha: string;
    message: string;
    author: string;
    avatarUrl: string;
    date: string;
    url: string;
  }>;
  pulls: Array<{
    number: number;
    title: string;
    author: string;
    avatarUrl: string;
    branch: string;
    state: string;
    createdAt: string;
    url: string;
  }>;
  issues: Array<{
    number: number;
    title: string;
    author: string;
    labels: string[];
    createdAt: string;
    url: string;
  }>;
  branches: string[];
}

export interface Sprint {
  _id: string;
  name: string;
  projectId: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: 'planning' | 'active' | 'completed';
}

export interface Subtask {
  _id?: string;
  title: string;
  completed: boolean;
}

export interface TaskComment {
  _id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface Task {
  _id: string;
  issueKey: string;
  title: string;
  description: string;
  projectId: { _id: string; key: string; name: string; color: string } | string;
  sprintId: { _id: string; name: string; status: string } | string | null;
  assigneeId: {
    _id: string;
    name: string;
    email: string;
    role: UserRole;
    title: string;
    avatarColor: string;
    presenceStatus: PresenceStatus;
  } | null;
  reporterId: { _id: string; name: string; email: string; role: UserRole } | null;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  storyPoints: number;
  estimatedMinutes: number;
  loggedMinutes: number;
  gitBranch: string;
  prUrl: string;
  prStatus: PrStatus;
  isBlocked: boolean;
  blockerReason: string;
  blockedAt: string | null;
  tags: string[];
  subtasks: Subtask[];
  comments: TaskComment[];
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkSession {
  _id: string;
  userId: string;
  taskId: TaskRef;
  projectId: { _id: string; key: string; name: string; color: string };
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  elapsedSeconds?: number;
  mode: 'deep_focus' | 'pair_programming' | 'code_review' | 'debugging';
  note: string;
  isActive: boolean;
}

export interface RequestCycleTelemetry {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  responseTime: string;
  authStatus: string;
  rbacRole: string;
  timestamp: string;
}

export interface AuthVerifyResponse {
  authenticated: boolean;
  requestId: string | null;
  authContext: {
    authenticated: boolean;
    userId: string | null;
    email: string | null;
    role: string;
    permissions: string[];
    authMethod: string;
  };
  tokenIssuedAt: string | null;
  tokenExpiresAt: string | null;
  user: User;
}

export interface RbacMatrixResponse {
  requestId: string | null;
  currentRole: UserRole;
  grantedPermissions: string[];
  matrix: Record<UserRole, string[]>;
}

export interface ServerCycleEntry {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  role: string;
  timestamp: string;
}

export interface MonitoredMember extends User {
  activeSession: WorkSession | null;
  todayLoggedMinutes: number;
  taskStats: {
    total: number;
    inProgress: number;
    inReview: number;
    blocked: number;
    done: number;
    points: number;
  };
}

export interface LiveMonitorData {
  serverTime: string;
  summary: {
    totalMembers: number;
    workingNowCount: number;
    deepFocusCount: number;
    inReviewCount: number;
    blockedCount: number;
    idleCount: number;
    activeTimersCount: number;
    openBlockersCount: number;
    totalTodayMinutes: number;
  };
  members: MonitoredMember[];
  blockedTasks: Task[];
}

export interface StandupUpdate {
  _id: string;
  userId: {
    _id: string;
    name: string;
    role: UserRole;
    title: string;
    department: string;
    avatarColor: string;
  };
  dateKey: string;
  yesterday: string;
  today: string;
  blockers: string;
  mood: 'energized' | 'steady' | 'stretched' | 'blocked';
  linkedTaskIds: TaskRef[];
  createdAt: string;
}

export interface ActivityLog {
  _id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  issueKey: string;
  taskId: string | null;
  summary: string;
  createdAt: string;
}

export interface AnalyticsData {
  activeSprint: Sprint | null;
  totalTasks: number;
  totalPoints: number;
  completedPoints: number;
  completionRate: number;
  totalSessionsCount: number;
  statusCounts: Record<TaskStatus, number>;
  workload: Array<{
    userId: string;
    name: string;
    role: UserRole;
    department: string;
    avatarColor: string;
    activeTasks: number;
    completedTasks: number;
    assignedPoints: number;
    assignedHours: number;
    loggedHours: number;
    capacityHours: number;
  }>;
  burndown: Array<{ day: string; ideal: number; actual: number }>;
  projectBreakdown: Array<{
    key: string;
    name: string;
    color: string;
    total: number;
    done: number;
    loggedMinutes: number;
  }>;
}

export interface EngineerFitCandidate {
  userId: string;
  name: string;
  title: string;
  department: string;
  avatarColor: string;
  presenceStatus: PresenceStatus;
  utilizationPct: number;
  fitScore: number;
  reason: string;
}

export interface SprintRiskTask {
  taskId: string;
  issueKey: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  assignee: Task['assigneeId'];
  riskScore: number;
  riskLevel: 'critical' | 'high' | 'moderate';
  reasons: string[];
  recommendedAction: string;
  bestFitAssignee: EngineerFitCandidate | null;
}

export interface RebalanceSuggestion {
  taskId: string;
  issueKey: string;
  taskTitle: string;
  fromUser: { userId: string; name: string; utilizationPct: number };
  toUser: { userId: string; name: string; utilizationPct: number };
  rationale: string;
}

export interface SquadBalanceMember {
  userId: string;
  name: string;
  role: UserRole;
  title: string;
  department: string;
  avatarColor: string;
  presenceStatus: PresenceStatus;
  skills: string[];
  activeTasks: number;
  doneTasks: number;
  activePoints: number;
  assignedHours: number;
  capacityHours: number;
  utilizationPct: number;
  band: 'overloaded' | 'optimal' | 'available';
}

export interface SprintBriefResponse {
  generatedAt: string;
  forecast: {
    status: 'on_track' | 'at_risk' | 'critical';
    healthScore: number;
    completionPct: number;
    projectedCompletionPct: number;
    completedPoints: number;
    totalPoints: number;
    blockerCount: number;
    ciFailingCount: number;
    unassignedUrgentCount: number;
    blockerDragHours: number;
    headline: string;
  };
  atRiskTasks: SprintRiskTask[];
  rebalanceSuggestions: RebalanceSuggestion[];
  squadBalance: SquadBalanceMember[];
  executiveDigestMarkdown: string;
}

export interface ArchitectTicketResponse {
  source: string;
  draft: {
    title: string;
    description: string;
    category: TaskCategory;
    priority: TaskPriority;
    storyPoints: number;
    estimatedMinutes: number;
    gitBranch: string;
    projectId: string;
    projectKey: string;
    assigneeId: string;
    subtasks: Subtask[];
  };
  targetDepartment: string;
  recommendedAssignees: EngineerFitCandidate[];
}

export interface BlockerTriageResponse {
  issueKey: string;
  targetDepartment: string;
  triageSteps: string[];
  suggestedPair: EngineerFitCandidate[];
  suggestedPingMessage: string;
}
