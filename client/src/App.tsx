import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BellRing,
  CheckCircle2,
  FolderKanban,
  GitBranch,
  MessageSquareCode,
  Radio,
  ShieldAlert,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './lib/api';
import { AppLang } from './lib/i18n';
import { connectSocket, disconnectSocket } from './lib/socket';
import {
  ActivityLog,
  AnalyticsData,
  LiveMonitorData,
  MonitoredMember,
  PresenceStatus,
  Project,
  SprintBriefResponse,
  StandupUpdate,
  Subtask,
  Task,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  User,
  Workspace,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { NavTab, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TLLiveMonitor } from './components/TLLiveMonitor';
import { SprintBoard } from './components/SprintBoard';
import { TaskDrawer } from './components/TaskDrawer';
import { StandupsView } from './components/StandupsView';
import { AnalyticsView } from './components/AnalyticsView';
import { IntelligenceCopilotView } from './components/IntelligenceCopilotView';
import { CommandPalette } from './components/CommandPalette';
import { CreateTaskModal } from './components/CreateTaskModal';
import { NudgeModal } from './components/NudgeModal';
import { FocusTheatreModal } from './components/FocusTheatreModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { RepoTrackerView } from './components/RepoTrackerView';
import { SecurityRbacView } from './components/SecurityRbacView';
import { TeamDirectoryView } from './components/TeamDirectoryView';
import { SettingsModal } from './components/SettingsModal';

interface Toast {
  id: string;
  title: string;
  body?: string;
  tone: 'info' | 'success' | 'alert';
}

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('taskflow_ios_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [lang, setLang] = useState<AppLang>(() => {
    const saved = localStorage.getItem('taskflow_lang');
    return saved === 'ta' ? 'ta' : 'en';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('taskflow_ios_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('taskflow_lang', lang);
  }, [lang]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'ta' : 'en'));
  }, []);

  const [activeTab, setActiveTab] = useState<NavTab>('monitor');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');

  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [standups, setStandups] = useState<StandupUpdate[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [monitorData, setMonitorData] = useState<LiveMonitorData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [brief, setBrief] = useState<SprintBriefResponse | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] = useState<TaskStatus>('todo');
  const [nudgeTarget, setNudgeTarget] = useState<MonitoredMember | null>(null);
  const [zenFocusOpen, setZenFocusOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [boot, tasksRes, liveRes, analyticsRes, briefRes] = await Promise.all([
        api.bootstrap(),
        api.getTasks(),
        api.getLiveMonitor(),
        api.getAnalytics(),
        api.getIntelligenceBrief().catch(() => null),
      ]);
      setProjects(boot.projects);
      setUsers(boot.users);
      setStandups(boot.standups);
      setActivities(boot.activities);
      if (boot.workspace) setWorkspace(boot.workspace);
      setTasks(tasksRes.tasks);
      setMonitorData(liveRes);
      setAnalytics(analyticsRes);
      if (briefRes) setBrief(briefRes);

      setSelectedTask((curr) =>
        curr ? tasksRes.tasks.find((t) => t._id === curr._id) || null : null
      );
    } catch (err) {
      console.error('Failed to sync workspace data:', err);
    }
  }, []);

  // Restore session on mount
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }

    api
      .me()
      .then((res) => {
        setCurrentUser(res.user);
        if (res.workspace) setWorkspace(res.workspace);
        setActiveTab(res.user.role === 'team_lead' ? 'monitor' : 'board');
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setBooting(false));
  }, []);

  // Load workspace + bind Socket.IO (or smart polling on serverless hosts)
  useEffect(() => {
    if (!currentUser) return;

    loadWorkspaceData();
    const socket = connectSocket();

    if (!socket) {
      setSocketConnected(true);
      const pollId = setInterval(() => {
        if (!document.hidden) {
          loadWorkspaceData();
        }
      }, 12000);
      const onVis = () => {
        if (!document.hidden) loadWorkspaceData();
      };
      document.addEventListener('visibilitychange', onVis);
      return () => {
        clearInterval(pollId);
        document.removeEventListener('visibilitychange', onVis);
      };
    }

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onMonitorUpdate = () => {
      api.getLiveMonitor().then(setMonitorData).catch(() => {});
      api.me().then((r) => setCurrentUser(r.user)).catch(() => {});
    };

    const onTaskUpdated = () => {
      api
        .getTasks()
        .then((res) => {
          setTasks(res.tasks);
          setSelectedTask((curr) =>
            curr ? res.tasks.find((t) => t._id === curr._id) || null : null
          );
        })
        .catch(() => {});
      api.getAnalytics().then(setAnalytics).catch(() => {});
      api.getIntelligenceBrief().then(setBrief).catch(() => {});
    };

    const onActivityNew = (entry: ActivityLog) => {
      setActivities((prev) => [entry, ...prev.slice(0, 49)]);
    };

    const onStandupNew = (st: StandupUpdate) => {
      setStandups((prev) => [st, ...prev]);
    };

    const onBlockerAlert = (payload: { task: Task }) => {
      pushToast({
        tone: 'alert',
        title: `Blocker Raised on ${payload.task.issueKey}`,
        body: payload.task.blockerReason || payload.task.title,
      });
    };

    const onTlNudge = (payload: {
      fromName: string;
      targetUserId: string;
      message: string;
      issueKey?: string;
    }) => {
      if (payload.targetUserId === currentUser._id) {
        pushToast({
          tone: 'info',
          title: `TL Ping from ${payload.fromName}`,
          body: payload.message,
        });
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('monitor:update', onMonitorUpdate);
    socket.on('task:updated', onTaskUpdated);
    socket.on('activity:new', onActivityNew);
    socket.on('standup:new', onStandupNew);
    socket.on('blocker:alert', onBlockerAlert);
    socket.on('tl:nudge', onTlNudge);

    if (socket.connected) setSocketConnected(true);

    const heartbeatId = setInterval(() => {
      socket.emit('presence:heartbeat');
    }, 30000);

    return () => {
      clearInterval(heartbeatId);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('monitor:update', onMonitorUpdate);
      socket.off('task:updated', onTaskUpdated);
      socket.off('activity:new', onActivityNew);
      socket.off('standup:new', onStandupNew);
      socket.off('blocker:alert', onBlockerAlert);
      socket.off('tl:nudge', onTlNudge);
    };
  }, [currentUser?._id, loadWorkspaceData, pushToast]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, C for Create, B for Sidebar)
  useEffect(() => {
    if (!currentUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        setCommandOpen(false);
        setCreateTaskOpen(false);
        setZenFocusOpen(false);
        setShortcutsOpen(false);
        setSettingsOpen(false);
        setNudgeTarget(null);
        setSelectedTask(null);
        return;
      }

      if (inInput) return;

      if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setCreateDefaultStatus('todo');
        setCreateTaskOpen(true);
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
      } else if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setZenFocusOpen((v) => !v);
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === '1') {
        setActiveTab('monitor');
      } else if (e.key === '2') {
        setActiveTab('board');
      } else if (e.key === '3') {
        setActiveTab('my_focus');
      } else if (e.key === '4') {
        setActiveTab('standups');
      } else if (e.key === '5') {
        setActiveTab('analytics');
      } else if (e.key === '6') {
        setActiveTab('repos');
      } else if (e.key === '7') {
        setActiveTab('copilot');
      } else if (e.key === '8') {
        setActiveTab('team');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentUser]);

  const handleAuthenticated = (token: string, user: User, ws?: Workspace | null) => {
    setStoredToken(token);
    setCurrentUser(user);
    if (ws) setWorkspace(ws);
    setActiveTab(user.role === 'team_lead' ? 'monitor' : 'board');
  };

  const handleQuickSwitchRole = async (email: string) => {
    try {
      const res = await api.demoLogin(email);
      disconnectSocket();
      setStoredToken(res.token);
      setCurrentUser(res.user);
      if (res.workspace) setWorkspace(res.workspace);
      setActiveTab(res.user.role === 'team_lead' ? 'monitor' : 'board');
      pushToast({
        tone: 'info',
        title: `Switched to ${res.user.name}`,
        body: `Role: ${res.user.title}`,
      });
    } catch (err) {
      pushToast({
        tone: 'alert',
        title: 'Switch failed',
        body: err instanceof Error ? err.message : 'Could not switch account',
      });
    }
  };

  const handleLogout = () => {
    disconnectSocket();
    setStoredToken(null);
    setCurrentUser(null);
    setMonitorData(null);
  };

  const handleChangePresence = async (presenceStatus: PresenceStatus) => {
    try {
      const res = await api.updatePresence({ presenceStatus });
      setCurrentUser(res.user);
      loadWorkspaceData();
    } catch (err) {
      pushToast({ tone: 'alert', title: 'Status update failed', body: String(err) });
    }
  };

  const handleStartFocus = async (taskId: string) => {
    try {
      const res = await api.startSession({ taskId, mode: 'deep_focus' });
      setCurrentUser(res.user);
      await loadWorkspaceData();
      pushToast({
        tone: 'success',
        title: 'Deep Focus Timer Started',
        body: 'Team Lead Live Monitor updated in real time.',
      });
    } catch (err) {
      pushToast({ tone: 'alert', title: 'Could not start timer', body: String(err) });
    }
  };

  const handleStopFocus = async () => {
    try {
      const res = await api.stopSession({ nextPresence: 'active' });
      if (res.user) setCurrentUser(res.user);
      await loadWorkspaceData();
      pushToast({
        tone: 'success',
        title: 'Focus Session Logged',
        body: res.minutesLogged ? `Recorded ${res.minutesLogged}m to ticket & MongoDB.` : 'Timer stopped.',
      });
    } catch (err) {
      pushToast({ tone: 'alert', title: 'Could not stop timer', body: String(err) });
    }
  };

  const handleMoveTask = async (taskId: string, status: TaskStatus) => {
    // Optimistic update
    setTasks((prev) => prev.map((t) => (t._id === taskId ? { ...t, status } : t)));
    try {
      await api.updateTask(taskId, { status });
      await loadWorkspaceData();
    } catch (err) {
      await loadWorkspaceData();
      pushToast({ tone: 'alert', title: 'Move failed', body: String(err) });
    }
  };

  const handleUpdateTask = async (taskId: string, payload: Record<string, unknown>) => {
    const res = await api.updateTask(taskId, payload);
    setTasks((prev) => prev.map((t) => (t._id === taskId ? res.task : t)));
    setSelectedTask(res.task);
    await loadWorkspaceData();
  };

  const handleAddComment = async (taskId: string, body: string) => {
    const res = await api.addComment(taskId, body);
    setTasks((prev) => prev.map((t) => (t._id === taskId ? res.task : t)));
    setSelectedTask(res.task);
  };

  const handleDeleteTask = async (taskId: string) => {
    await api.deleteTask(taskId);
    setTasks((prev) => prev.filter((t) => t._id !== taskId));
    await loadWorkspaceData();
    pushToast({ tone: 'info', title: 'Ticket deleted' });
  };

  const handleCreateTask = async (payload: {
    title: string;
    description: string;
    projectId: string;
    assigneeId: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    category: TaskCategory;
    storyPoints: number;
    estimatedMinutes: number;
    gitBranch: string;
    subtasks?: Subtask[];
  }) => {
    const res = await api.createTask(payload);
    setTasks((prev) => [res.task, ...prev]);
    await loadWorkspaceData();
    pushToast({
      tone: 'success',
      title: `Created ${res.task.issueKey}`,
      body: res.task.title,
    });
  };

  const handleAssignTaskFromCopilot = async (taskId: string, assigneeId: string, label?: string) => {
    await api.updateTask(taskId, { assigneeId });
    await loadWorkspaceData();
    pushToast({
      tone: 'success',
      title: label ? `Assigned to ${label}` : 'Assignee updated',
      body: 'Sprint workload & risk radar refreshed.',
    });
  };

  const handlePostStandup = async (payload: {
    yesterday: string;
    today: string;
    blockers: string;
    mood: 'energized' | 'steady' | 'stretched' | 'blocked';
    linkedTaskIds: string[];
  }) => {
    await api.createStandup(payload);
    await loadWorkspaceData();
    pushToast({ tone: 'success', title: 'Standup Published' });
  };

  const handleSendNudge = async (targetUserId: string, message: string, issueKey?: string) => {
    const res = await api.nudgeMember({ targetUserId, message, issueKey });
    pushToast({
      tone: 'success',
      title: `Ping sent to ${res.targetName}`,
      body: message,
    });
  };

  const handleTrackRepo = async (payload: { repoUrl: string; key?: string; name?: string }) => {
    const res = await api.trackRepo(payload);
    await loadWorkspaceData();
    pushToast({
      tone: 'success',
      title: res.alreadyTracked ? `Opened ${res.project.key}` : `Connected ${res.project.key}`,
      body: res.project.repoUrl || res.project.name,
    });
    return res.project;
  };

  const handleUpdateProjectRepo = async (projectId: string, repoUrl: string) => {
    const res = await api.updateProjectRepo(projectId, { repoUrl });
    await loadWorkspaceData();
    pushToast({
      tone: 'success',
      title: `Updated ${res.project.key} Repo Link`,
      body: res.project.repoUrl || 'Repository link cleared',
    });
  };

  const handleImportRepoItem = async (payload: {
    title: string;
    description: string;
    projectId: string;
    gitBranch?: string;
    prUrl?: string;
    prStatus?: 'open' | 'draft' | 'none';
  }) => {
    const res = await api.createTask({
      ...payload,
      status: 'todo',
      priority: 'high',
      category: 'feature',
    });
    await loadWorkspaceData();
    pushToast({
      tone: 'success',
      title: `Imported ${res.task.issueKey}`,
      body: res.task.title,
    });
  };

  if (booting) {
    return (
      <div className="min-h-screen ambient-glow ios-texture flex items-center justify-center">
        <div className="flex flex-col items-center gap-3.5">
          <div className="w-11 h-11 rounded-[14px] bg-gradient-to-b from-[#0A84FF] to-[#0071E3] animate-pulse shadow-lg shadow-[#0071E3]/25" />
          <span className="text-[13px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            Connecting TaskFlow Telemetry...
          </span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        theme={theme}
        onToggleTheme={toggleTheme}
        lang={lang}
        onToggleLang={toggleLang}
      />
    );
  }

  return (
    <div className="min-h-screen ambient-glow ios-texture text-[#1D1D1F] dark:text-[#F5F5F7] flex">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={setSelectedProjectId}
        currentUser={currentUser}
        workspace={workspace}
        onOpenSettings={() => setSettingsOpen(true)}
        openBlockersCount={monitorData?.summary.openBlockersCount || 0}
        workingNowCount={monitorData?.summary.workingNowCount || 0}
        lang={lang}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopBar
          activeTab={activeTab}
          currentUser={currentUser}
          socketConnected={socketConnected}
          theme={theme}
          onToggleTheme={toggleTheme}
          lang={lang}
          onToggleLang={toggleLang}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onOpenCreateTask={() => {
            setCreateDefaultStatus('todo');
            setCreateTaskOpen(true);
          }}
          onInspectActiveTask={() => {
            if (currentUser.currentTask?._id) {
              const found = tasks.find((t) => t._id === currentUser.currentTask?._id);
              if (found) setSelectedTask(found);
            }
          }}
          onOpenZenFocus={() => setZenFocusOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onChangePresence={handleChangePresence}
          onStopFocusTimer={handleStopFocus}
          onQuickSwitchRole={handleQuickSwitchRole}
          demoUsers={users}
          onLogout={handleLogout}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'monitor' && (
                <TLLiveMonitor
                  monitorData={monitorData}
                  activities={activities}
                  brief={brief}
                  currentUser={currentUser}
                  lang={lang}
                  onInspectTaskById={(id) => {
                    const found = tasks.find((t) => t._id === id);
                    if (found) setSelectedTask(found);
                  }}
                  onResolveBlocker={(bt) =>
                    handleUpdateTask(bt._id, {
                      status: 'in_progress',
                      isBlocked: false,
                      blockerReason: '',
                    })
                  }
                  onNudgeMember={setNudgeTarget}
                  onStartFocusOnTask={handleStartFocus}
                  onOpenCopilot={() => setActiveTab('copilot')}
                />
              )}

              {activeTab === 'board' && (
                <SprintBoard
                  tasks={tasks}
                  projects={projects}
                  users={users}
                  currentUser={currentUser}
                  selectedProjectId={selectedProjectId}
                  onSelectProject={setSelectedProjectId}
                  onSelectTask={setSelectedTask}
                  onMoveTask={handleMoveTask}
                  onStartFocus={handleStartFocus}
                  onOpenCreateTask={(st) => {
                    setCreateDefaultStatus(st || 'todo');
                    setCreateTaskOpen(true);
                  }}
                />
              )}

              {activeTab === 'my_focus' && (
                <SprintBoard
                  tasks={tasks}
                  projects={projects}
                  users={users}
                  currentUser={currentUser}
                  selectedProjectId={selectedProjectId}
                  onSelectProject={setSelectedProjectId}
                  onlyMyTasks
                  onSelectTask={setSelectedTask}
                  onMoveTask={handleMoveTask}
                  onStartFocus={handleStartFocus}
                  onOpenCreateTask={(st) => {
                    setCreateDefaultStatus(st || 'todo');
                    setCreateTaskOpen(true);
                  }}
                />
              )}

              {activeTab === 'standups' && (
                <StandupsView
                  standups={standups}
                  tasks={tasks}
                  onPostStandup={handlePostStandup}
                />
              )}

              {activeTab === 'analytics' && <AnalyticsView analytics={analytics} />}

              {activeTab === 'copilot' && (
                <IntelligenceCopilotView
                  brief={brief}
                  onRefreshBrief={loadWorkspaceData}
                  onInspectTaskById={(id) => {
                    const found = tasks.find((t) => t._id === id);
                    if (found) setSelectedTask(found);
                  }}
                  onAssignTask={handleAssignTaskFromCopilot}
                  onCreateArchitectedTask={handleCreateTask}
                  onSendNudge={handleSendNudge}
                />
              )}

              {activeTab === 'repos' && (
                <RepoTrackerView
                  projects={projects}
                  tasks={tasks}
                  onTrackRepo={handleTrackRepo}
                  onUpdateProjectRepo={handleUpdateProjectRepo}
                  onImportToTask={handleImportRepoItem}
                  onInspectTask={setSelectedTask}
                />
              )}

              {activeTab === 'team' && (
                <TeamDirectoryView
                  currentUser={currentUser}
                  workspace={workspace}
                  onWorkspaceUpdated={loadWorkspaceData}
                  onNotify={pushToast}
                />
              )}

              {activeTab === 'security' && (
                <SecurityRbacView currentUser={currentUser} onNotify={pushToast} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Overlays & Modals */}
      <TaskDrawer
        task={selectedTask}
        users={users}
        onClose={() => setSelectedTask(null)}
        onUpdateTask={handleUpdateTask}
        onAddComment={handleAddComment}
        onDeleteTask={handleDeleteTask}
        onStartFocus={handleStartFocus}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        tasks={tasks}
        onNavigate={setActiveTab}
        onSelectTask={setSelectedTask}
        onOpenCreateTask={() => {
          setCreateDefaultStatus('todo');
          setCreateTaskOpen(true);
        }}
        onStartFocus={handleStartFocus}
      />

      <CreateTaskModal
        open={createTaskOpen}
        defaultStatus={createDefaultStatus}
        projects={projects}
        users={users}
        onClose={() => setCreateTaskOpen(false)}
        onCreate={handleCreateTask}
      />

      <NudgeModal
        member={nudgeTarget}
        onClose={() => setNudgeTarget(null)}
        onSend={handleSendNudge}
      />

      <FocusTheatreModal
        open={zenFocusOpen}
        currentUser={currentUser}
        task={tasks.find((t) => t._id === currentUser.currentTask?._id) || null}
        onClose={() => setZenFocusOpen(false)}
        onStopFocus={handleStopFocus}
        onToggleSubtask={(taskId, subtasks) => handleUpdateTask(taskId, { subtasks })}
        onOpenTaskDrawer={(task) => setSelectedTask(task)}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        currentUser={currentUser}
        workspace={workspace}
        onClose={() => setSettingsOpen(false)}
        onProfileSaved={(updatedUser) => {
          setCurrentUser(updatedUser);
          loadWorkspaceData();
        }}
        onNotify={pushToast}
      />

      {/* iOS Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 ios-glass rounded-full px-2 py-1.5 flex items-center justify-around">
        {(
          [
            { id: 'monitor', label: 'Monitor', icon: Radio },
            { id: 'board', label: 'Board', icon: FolderKanban },
            { id: 'my_focus', label: 'Focus', icon: Timer },
            { id: 'standups', label: 'Standup', icon: MessageSquareCode },
            { id: 'analytics', label: 'Stats', icon: BarChart3 },
            { id: 'copilot', label: 'Copilot', icon: Sparkles },
            { id: 'team', label: 'Team', icon: Users },
            { id: 'repos', label: 'Repos', icon: GitBranch },
          ] as const
        ).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-[#0071E3] dark:text-[#0A84FF] bg-[#007AFF]/10'
                  : 'text-[#6E6E73] dark:text-[#A1A1A6]'
              }`}
            >
              <item.icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* iOS Notification Banner Toasts */}
      <div className="fixed bottom-5 right-5 z-[60] space-y-2.5 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className={`pointer-events-auto ios-glass rounded-[18px] p-3.5 flex items-start gap-3 ${
                toast.tone === 'alert'
                  ? 'border-[#FF3B30]/35 text-[#1D1D1F] dark:text-[#F5F5F7]'
                  : toast.tone === 'success'
                  ? 'border-[#34C759]/35 text-[#1D1D1F] dark:text-[#F5F5F7]'
                  : 'border-[#007AFF]/30 text-[#1D1D1F] dark:text-[#F5F5F7]'
              }`}
            >
              {toast.tone === 'alert' ? (
                <div className="p-1.5 rounded-full bg-[#FF3B30]/12 text-[#FF3B30] shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
              ) : toast.tone === 'success' ? (
                <div className="p-1.5 rounded-full bg-[#34C759]/12 text-[#34C759] shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              ) : (
                <div className="p-1.5 rounded-full bg-[#007AFF]/12 text-[#007AFF] shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0 pt-0.5">
                <div className="text-[13px] font-semibold leading-tight">{toast.title}</div>
                {toast.body && (
                  <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5 leading-snug">
                    {toast.body}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default App;
