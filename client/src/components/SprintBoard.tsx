import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  Filter,
  GitBranch,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
} from 'lucide-react';
import {
  formatMinutesHuman,
  getInitials,
  PRIORITY_META,
  PR_STATUS_META,
  TASK_STATUS_META,
} from '../lib/format';
import { Project, Task, TaskStatus, User } from '../types';
import { SpotlightCard } from './SpotlightCard';

interface SprintBoardProps {
  tasks: Task[];
  projects: Project[];
  users: User[];
  currentUser: User;
  selectedProjectId: string;
  onSelectProject: (projectId: string) => void;
  onlyMyTasks?: boolean;
  onSelectTask: (task: Task) => void;
  onMoveTask: (taskId: string, status: TaskStatus) => void;
  onStartFocus: (taskId: string) => void;
  onOpenCreateTask: (defaultStatus?: TaskStatus) => void;
}

const BOARD_COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'blocked', 'done'];

const NEXT_STATUS_MAP: Partial<Record<TaskStatus, TaskStatus>> = {
  backlog: 'todo',
  todo: 'in_progress',
  in_progress: 'in_review',
  in_review: 'done',
};

const CATEGORY_BADGE: Record<string, { label: string; cls: string }> = {
  security: { label: 'Security', cls: 'bg-[#AF52DE]/10 text-[#8944AB] dark:text-[#BF5AF2]' },
  feature: { label: 'Feature', cls: 'bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF]' },
  infra: { label: 'Infra', cls: 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158]' },
  tech_debt: { label: 'Tech Debt', cls: 'bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A]' },
  bug: { label: 'Bug', cls: 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF453A]' },
};

export const SprintBoard: React.FC<SprintBoardProps> = ({
  tasks,
  projects,
  users,
  currentUser,
  selectedProjectId,
  onSelectProject,
  onlyMyTasks = false,
  onSelectTask,
  onMoveTask,
  onStartFocus,
  onOpenCreateTask,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [includeBacklog, setIncludeBacklog] = useState(false);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const visibleColumns: TaskStatus[] = includeBacklog
    ? ['backlog', ...BOARD_COLUMNS]
    : BOARD_COLUMNS;

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const pId = typeof t.projectId === 'string' ? t.projectId : t.projectId?._id;
      if (selectedProjectId !== 'all' && pId !== selectedProjectId) return false;
      if (onlyMyTasks && t.assigneeId?._id !== currentUser._id) return false;
      if (assigneeFilter !== 'all' && t.assigneeId?._id !== assigneeFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          t.title.toLowerCase().includes(q) ||
          t.issueKey.toLowerCase().includes(q) ||
          (t.gitBranch || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [tasks, selectedProjectId, onlyMyTasks, currentUser._id, assigneeFilter, priorityFilter, search]);

  const totalPoints = filteredTasks.reduce((s, t) => s + (t.storyPoints || 0), 0);
  const donePoints = filteredTasks
    .filter((t) => t.status === 'done')
    .reduce((s, t) => s + (t.storyPoints || 0), 0);
  const pctDone = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    const taskId = e.dataTransfer.getData('text/task-id');
    if (taskId) {
      onMoveTask(taskId, targetStatus);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-[1680px] mx-auto pb-24 md:pb-8">
      {/* Cycle Progress Summary Ribbon */}
      <div className="ios-glass rounded-[22px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
              Cycle Completion
            </div>
            <div className="font-display text-[20px] font-extrabold text-gradient-emerald tabular-nums">
              {pctDone}%{' '}
              <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                ({donePoints}/{totalPoints} pts)
              </span>
            </div>
          </div>
          <div className="w-40 h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#34C759] to-[#007AFF] transition-all duration-500"
              style={{ width: `${pctDone}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.04] dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => onSelectProject('all')}
              className={`relative px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                selectedProjectId === 'all'
                  ? 'text-[#1D1D1F] dark:text-white'
                  : 'text-[#6E6E73] dark:text-[#A1A1A6]'
              }`}
            >
              {selectedProjectId === 'all' && (
                <motion.span
                  layoutId="board-stream-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-white dark:bg-[#2C2C2E] shadow-xs"
                />
              )}
              <span className="relative z-10">All</span>
            </button>
            {projects.map((p) => {
              const active = selectedProjectId === p._id;
              return (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => onSelectProject(p._id)}
                  className={`relative flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    active ? 'text-[#1D1D1F] dark:text-white' : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="board-stream-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#2C2C2E] shadow-xs"
                    />
                  )}
                  <span
                    className="relative z-10 w-2 h-2 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="relative z-10 font-mono">{p.key}</span>
                </button>
              );
            })}
          </div>
          <span className="text-[12px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
            {filteredTasks.length} tickets ·{' '}
            <span className="text-[#D70015] dark:text-[#FF453A] font-semibold">
              {filteredTasks.filter((t) => t.isBlocked).length} blocked
            </span>
          </span>
        </div>
      </div>

      {/* Apple-style Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="board-search"
              name="search"
              aria-label="Search tickets, keys, branches"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets, keys, branches..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] shadow-2xs focus:outline-none focus:border-[#007AFF]"
            />
          </div>

          {!onlyMyTasks && (
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#86868B]" />
              <select
                id="board-assignee-filter"
                name="assigneeFilter"
                aria-label="Filter by assignee"
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="px-3 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Engineers</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <select
            id="board-priority-filter"
            name="priorityFilter"
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs focus:outline-none cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] cursor-pointer select-none px-2.5">
            <input
              type="checkbox"
              checked={includeBacklog}
              onChange={(e) => setIncludeBacklog(e.target.checked)}
              className="rounded accent-[#007AFF]"
            />
            <span>Show Backlog</span>
          </label>
        </div>

        {/* iOS Segmented View Toggle */}
        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.04] dark:border-white/[0.06]">
            {(
              [
                { id: 'kanban', label: 'Board', icon: LayoutGrid },
                { id: 'list', label: 'List', icon: List },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`relative flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === m.id
                    ? 'text-[#1D1D1F] dark:text-white font-semibold'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {viewMode === m.id && (
                  <motion.span
                    layoutId="board-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#2C2C2E] shadow-xs"
                  />
                )}
                <m.icon className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">{m.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      {viewMode === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4 items-start">
          {visibleColumns.map((colStatus) => {
            const colMeta = TASK_STATUS_META[colStatus];
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            const isDragTarget = dragOverCol === colStatus;

            return (
              <div
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(colStatus);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => handleDrop(e, colStatus)}
                className={`w-[322px] shrink-0 rounded-[24px] border p-3.5 transition-colors ${
                  isDragTarget
                    ? 'bg-[#007AFF]/[0.08] border-[#007AFF]/40'
                    : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.07]'
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between px-1.5 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: colMeta.color }}
                    />
                    <span
                      className="font-display text-[13px] font-bold tracking-tight"
                      style={{ color: colMeta.color }}
                    >
                      {colMeta.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] text-[11px] font-mono font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCreateTask(colStatus)}
                    title={`Add task to ${colMeta.label}`}
                    className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Task Cards */}
                <div className="space-y-3 min-h-[120px]">
                  {colTasks.map((task) => {
                    const prio = PRIORITY_META[task.priority];
                    const pr = PR_STATUS_META[task.prStatus || 'none'];
                    const completedSubs = task.subtasks.filter((s) => s.completed).length;
                    const subPct =
                      task.subtasks.length > 0
                        ? Math.round((completedSubs / task.subtasks.length) * 100)
                        : 0;
                    const isActiveFocus =
                      currentUser.currentTask?._id === task._id && !!currentUser.activeSessionId;

                    return (
                      <motion.div
                        layout
                        key={task._id}
                        draggable
                        onDragStart={(e) => {
                          (e as unknown as React.DragEvent).dataTransfer.setData('text/task-id', task._id);
                        }}
                        onClick={() => onSelectTask(task)}
                        whileHover={{ y: -2.5 }}
                        transition={{ duration: 0.16 }}
                      >
                        <SpotlightCard
                          className={`group ios-card rounded-[20px] p-4 cursor-pointer space-y-3 ${
                            task.isBlocked
                              ? 'border-[#FF3B30]/35 bg-[#FF3B30]/[0.04] dark:bg-[#FF453A]/[0.08]'
                              : isActiveFocus
                              ? 'border-[#34C759]/45 bg-[#34C759]/[0.05] dark:bg-[#30D158]/[0.09]'
                              : ''
                          }`}
                        >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-[11px] font-bold text-gradient-ocean shrink-0">
                              {task.issueKey}
                            </span>
                            {CATEGORY_BADGE[task.category] && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${CATEGORY_BADGE[task.category].cls}`}
                              >
                                {CATEGORY_BADGE[task.category].label}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${prio.badgeClass}`}
                            >
                              {prio.label}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] font-mono text-[10px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                              {task.storyPoints}pt
                            </span>
                          </div>
                        </div>

                        <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] leading-snug line-clamp-2">
                          {task.title}
                        </div>

                        {task.isBlocked && task.blockerReason && (
                          <div className="flex items-start gap-1.5 p-2.5 rounded-[12px] bg-[#FF3B30]/10 border border-[#FF3B30]/20 text-[11px] text-[#D70015] dark:text-[#FF453A]">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{task.blockerReason}</span>
                          </div>
                        )}

                        {task.subtasks.length > 0 && (
                          <div className="space-y-1">
                            <div className="h-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#34C759] transition-all duration-300"
                                style={{ width: `${subPct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                          {task.gitBranch ? (
                            <div className="flex items-center gap-1 truncate max-w-[155px]">
                              <GitBranch className="w-3 h-3 text-[#86868B] shrink-0" />
                              <span className="font-mono truncate">{task.gitBranch}</span>
                            </div>
                          ) : (
                            <span />
                          )}
                          {task.prStatus !== 'none' && (
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${pr.className}`}
                            >
                              {pr.label}
                            </span>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {task.assigneeId ? (
                              <div className="flex items-center gap-1.5">
                                <div
                                  className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                                  style={{ backgroundColor: task.assigneeId.avatarColor }}
                                >
                                  {getInitials(task.assigneeId.name)}
                                </div>
                                <span className="text-[11px] font-medium text-[#1D1D1F] dark:text-[#E5E5EA] truncate max-w-[100px]">
                                  {task.assigneeId.name.split(' ')[0]}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#86868B]">Unassigned</span>
                            )}

                            {task.subtasks.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#86868B]">
                                <CheckSquare className="w-3 h-3" />
                                {completedSubs}/{task.subtasks.length}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-mono text-[#86868B]">
                              {formatMinutesHuman(task.loggedMinutes)}
                            </span>
                            {NEXT_STATUS_MAP[task.status] && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveTask(task._id, NEXT_STATUS_MAP[task.status]!);
                                }}
                                title={`Advance to ${TASK_STATUS_META[NEXT_STATUS_MAP[task.status]!].label}`}
                                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full bg-[#007AFF]/12 hover:bg-[#007AFF]/24 text-[#0071E3] dark:text-[#0A84FF] transition-all cursor-pointer"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                            {!isActiveFocus && task.status !== 'done' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStartFocus(task._id);
                                }}
                                title="Start focus timer on this ticket"
                                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full bg-[#34C759]/14 hover:bg-[#34C759]/25 text-[#1B8A3A] dark:text-[#30D158] transition-all cursor-pointer"
                              >
                                <Play className="w-3 h-3 fill-current" />
                              </button>
                            )}
                          </div>
                        </div>
                        </SpotlightCard>
                      </motion.div>
                    );
                  })}

                  {colTasks.length === 0 && (
                    <div className="h-24 rounded-[16px] border border-dashed border-black/[0.1] dark:border-white/[0.1] flex items-center justify-center text-[12px] text-[#86868B]">
                      Drop ticket here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Apple-style High-Clarity List View */
        <div className="ios-card rounded-[24px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-[#86868B] bg-black/[0.02] dark:bg-white/[0.03]">
                  <th className="py-3.5 px-4">Key</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Assignee</th>
                  <th className="py-3.5 px-4">PR / CI</th>
                  <th className="py-3.5 px-4">Logged</th>
                  <th className="py-3.5 px-4 text-right">Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-[13px]">
                {filteredTasks.map((task) => {
                  const st = TASK_STATUS_META[task.status];
                  const pr = PR_STATUS_META[task.prStatus || 'none'];
                  const prio = PRIORITY_META[task.priority];
                  return (
                    <tr
                      key={task._id}
                      onClick={() => onSelectTask(task)}
                      className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-[12px] font-bold text-gradient-ocean whitespace-nowrap">
                        {task.issueKey}
                      </td>
                      <td className="py-3.5 px-4 text-[#1D1D1F] dark:text-[#F5F5F7] font-medium max-w-md truncate">
                        {task.title}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.pillClass}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${prio.badgeClass}`}>
                          {prio.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[#6E6E73] dark:text-[#A1A1A6]">
                        {task.assigneeId?.name || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${pr.className}`}>
                          {pr.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] whitespace-nowrap">
                        {formatMinutesHuman(task.loggedMinutes)} / {formatMinutesHuman(task.estimatedMinutes)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartFocus(task._id);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#34C759]/14 hover:bg-[#34C759]/24 text-[#1B8A3A] dark:text-[#30D158] border border-[#34C759]/25 text-[11px] font-semibold cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Start</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
