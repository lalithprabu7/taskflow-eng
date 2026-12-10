import {
  ActivityLog,
  AnalyticsData,
  ArchitectTicketResponse,
  AuthVerifyResponse,
  BlockerTriageResponse,
  DirectoryResponse,
  LiveMonitorData,
  PresenceStatus,
  Project,
  RbacMatrixResponse,
  RepoPulse,
  RequestCycleTelemetry,
  ServerCycleEntry,
  Sprint,
  SprintBriefResponse,
  StandupUpdate,
  Subtask,
  Task,
  User,
  Workspace,
} from '../types';

const TOKEN_KEY = 'taskflow_jwt_token';
const MAX_CLIENT_CYCLES = 30;
const clientCycleLog: RequestCycleTelemetry[] = [];
const cycleSubscribers = new Set<() => void>();

export function getClientCycleLog(): RequestCycleTelemetry[] {
  return [...clientCycleLog];
}

export function subscribeClientCycle(cb: () => void): () => void {
  cycleSubscribers.add(cb);
  return () => {
    cycleSubscribers.delete(cb);
  };
}

function recordClientCycle(entry: RequestCycleTelemetry) {
  clientCycleLog.unshift(entry);
  if (clientCycleLog.length > MAX_CLIENT_CYCLES) {
    clientCycleLog.length = MAX_CLIENT_CYCLES;
  }
  cycleSubscribers.forEach((cb) => cb());
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function rawFetch(path: string, options: RequestInit = {}) {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  const telemetry: RequestCycleTelemetry = {
    requestId: res.headers.get('x-request-id') || data.requestId || 'local',
    method: (options.method || 'GET').toUpperCase(),
    path,
    statusCode: res.status,
    responseTime: res.headers.get('x-response-time') || '—',
    authStatus: res.headers.get('x-auth-status') || (token ? 'authenticated' : 'anonymous'),
    rbacRole: res.headers.get('x-rbac-role') || 'guest',
    timestamp: new Date().toISOString(),
  };
  recordClientCycle(telemetry);

  return { res, data, telemetry };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { res, data } = await rawFetch(path, options);
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ token: string; user: User; workspace?: Workspace | null }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    role?: string;
    title?: string;
    department?: string;
    workspaceMode?: 'join' | 'create';
    inviteCode?: string;
    workspaceName?: string;
  }) =>
    request<{ token: string; user: User; workspace?: Workspace | null }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDemoAccounts: () =>
    request<{
      accounts: Array<{
        _id: string;
        name: string;
        email: string;
        role: User['role'];
        title: string;
        department: string;
        avatarColor: string;
        presenceStatus: PresenceStatus;
      }>;
    }>('/api/auth/demo-accounts'),

  demoLogin: (email: string) =>
    request<{ token: string; user: User; workspace?: Workspace | null }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  me: () =>
    request<{ user: User; workspace?: Workspace | null; authContext?: AuthVerifyResponse['authContext'] }>(
      '/api/auth/me'
    ),

  updateProfile: (payload: {
    name?: string;
    title?: string;
    department?: string;
    skills?: string[];
    capacityHoursPerWeek?: number;
    avatarColor?: string;
  }) =>
    request<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  verifyAuth: () => rawFetch('/api/auth/verify'),

  getRbacMatrix: () => request<RbacMatrixResponse>('/api/auth/rbac/matrix'),

  testLeadRbac: () => rawFetch('/api/auth/rbac/test-lead'),

  testPermission: (permission: string) =>
    rawFetch(`/api/auth/rbac/test-permission/${encodeURIComponent(permission)}`),

  getRequestCycles: (limit = 20) =>
    request<{ requestId: string | null; cycles: ServerCycleEntry[] }>(`/api/auth/cycles?limit=${limit}`),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ updated: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  logout: () =>
    request<{ loggedOut: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  // Workspace bootstrap & 100-user directory
  bootstrap: () =>
    request<{
      todayKey: string;
      workspace?: Workspace | null;
      projects: Project[];
      sprints: Sprint[];
      users: User[];
      standups: StandupUpdate[];
      activities: ActivityLog[];
    }>('/api/workspace/bootstrap'),

  getDirectory: (params?: { search?: string; department?: string; role?: string; page?: number; limit?: number }) => {
    const clean: Record<string, string> = {};
    if (params?.search) clean.search = params.search;
    if (params?.department) clean.department = params.department;
    if (params?.role) clean.role = params.role;
    if (params?.page) clean.page = String(params.page);
    if (params?.limit) clean.limit = String(params.limit);
    const qs = Object.keys(clean).length ? `?${new URLSearchParams(clean).toString()}` : '';
    return request<DirectoryResponse>(`/api/workspace/directory${qs}`);
  },

  updateMemberRole: (
    id: string,
    payload: { role?: User['role']; department?: string; capacityHoursPerWeek?: number }
  ) =>
    request<{ member: User }>(`/api/workspace/members/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  regenerateInvite: () =>
    request<{ workspace: Workspace }>('/api/workspace/regenerate-invite', {
      method: 'POST',
    }),

  simulateScale: (targetUsers = 100) =>
    request<{ createdUsers: number; createdTasks: number; totalUsers: number; message?: string }>(
      '/api/workspace/simulate-scale',
      {
        method: 'POST',
        body: JSON.stringify({ targetUsers }),
      }
    ),

  resetScale: () =>
    request<{ removedUsers: number; removedTasks: number; totalUsers: number }>(
      '/api/workspace/simulate-scale',
      {
        method: 'DELETE',
      }
    ),

  createStandup: (payload: {
    yesterday: string;
    today: string;
    blockers: string;
    mood: 'energized' | 'steady' | 'stretched' | 'blocked';
    linkedTaskIds?: string[];
  }) =>
    request<{ standup: StandupUpdate }>('/api/workspace/standups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  trackRepo: (payload: { repoUrl: string; key?: string; name?: string; color?: string }) =>
    request<{ project: Project; repoPulse: RepoPulse; alreadyTracked?: boolean }>(
      '/api/workspace/projects/track-repo',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateProjectRepo: (projectId: string, payload: { repoUrl?: string; name?: string; color?: string }) =>
    request<{ project: Project }>(`/api/workspace/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getRepoPulse: (repoUrl: string) =>
    request<{ pulse: RepoPulse }>(`/api/workspace/repos/pulse?repoUrl=${encodeURIComponent(repoUrl)}`),

  // Monitor (TL Live Cockpit)
  getLiveMonitor: () => request<LiveMonitorData>('/api/monitor/live'),

  getAnalytics: () => request<AnalyticsData>('/api/monitor/analytics'),

  updatePresence: (payload: {
    presenceStatus: PresenceStatus;
    currentNote?: string;
    targetUserId?: string;
  }) =>
    request<{ user: User }>('/api/monitor/presence', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  nudgeMember: (payload: { targetUserId: string; message: string; issueKey?: string }) =>
    request<{ sent: boolean; targetName: string }>('/api/monitor/nudge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Tasks
  getTasks: (params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return request<{ tasks: Task[] }>(`/api/tasks${qs}`);
  },

  createTask: (payload: {
    title: string;
    description?: string;
    projectId: string;
    assigneeId?: string | null;
    status?: string;
    priority?: string;
    category?: string;
    storyPoints?: number;
    estimatedMinutes?: number;
    gitBranch?: string;
    prUrl?: string;
    prStatus?: string;
    subtasks?: Subtask[];
  }) =>
    request<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (id: string, payload: Record<string, unknown>) =>
    request<{ task: Task }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addComment: (id: string, body: string) =>
    request<{ task: Task }>(`/api/tasks/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  deleteTask: (id: string) =>
    request<{ deleted: boolean }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    }),

  // Engineering Intelligence & AI Copilot
  getIntelligenceBrief: () => request<SprintBriefResponse>('/api/intelligence/brief'),

  architectTicket: (prompt: string) =>
    request<ArchitectTicketResponse>('/api/intelligence/architect-ticket', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),

  triageBlocker: (taskId: string) =>
    request<BlockerTriageResponse>('/api/intelligence/triage-blocker', {
      method: 'POST',
      body: JSON.stringify({ taskId }),
    }),

  // Focus Sessions
  startSession: (payload: {
    taskId: string;
    mode?: 'deep_focus' | 'pair_programming' | 'code_review' | 'debugging';
    note?: string;
  }) =>
    request<{ session: unknown; user: User }>('/api/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  stopSession: (payload?: { nextPresence?: PresenceStatus; note?: string }) =>
    request<{ stopped: boolean; durationSeconds?: number; minutesLogged?: number; user?: User }>(
      '/api/sessions/stop',
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    ),
};
