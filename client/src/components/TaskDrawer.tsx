import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  GitPullRequest,
  Play,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatMinutesHuman,
  formatRelativeTime,
  getInitials,
  PRIORITY_META,
  PR_STATUS_META,
  TASK_STATUS_META,
} from '../lib/format';
import { PrStatus, Task, TaskPriority, TaskStatus, User } from '../types';

interface TaskDrawerProps {
  task: Task | null;
  users: User[];
  onClose: () => void;
  onUpdateTask: (taskId: string, payload: Record<string, unknown>) => Promise<void>;
  onAddComment: (taskId: string, body: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onStartFocus: (taskId: string) => Promise<void>;
}

const STEPPER_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done'];

export const TaskDrawer: React.FC<TaskDrawerProps> = ({
  task,
  users,
  onClose,
  onUpdateTask,
  onAddComment,
  onDeleteTask,
  onStartFocus,
}) => {
  const [commentText, setCommentText] = useState('');
  const [newSubtask, setNewSubtask] = useState('');
  const [blockerText, setBlockerText] = useState('');
  const [showBlockerInput, setShowBlockerInput] = useState(false);

  if (!task) return null;

  const completedSubs = task.subtasks.filter((s) => s.completed).length;
  const subPct = task.subtasks.length > 0 ? Math.round((completedSubs / task.subtasks.length) * 100) : 0;

  const handleToggleSubtask = async (idx: number) => {
    const updated = task.subtasks.map((s, i) => (i === idx ? { ...s, completed: !s.completed } : s));
    await onUpdateTask(task._id, { subtasks: updated });
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    const updated = [...task.subtasks, { title: newSubtask.trim(), completed: false }];
    setNewSubtask('');
    await onUpdateTask(task._id, { subtasks: updated });
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const body = commentText.trim();
    setCommentText('');
    await onAddComment(task._id, body);
  };

  const handleRaiseBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateTask(task._id, {
      status: 'blocked',
      isBlocked: true,
      blockerReason: blockerText.trim() || 'Blocked — waiting on Team Lead review',
    });
    setBlockerText('');
    setShowBlockerInput(false);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end p-0 sm:p-3">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/35 dark:bg-black/65 backdrop-blur-md"
        />

        <motion.aside
          initial={{ x: '100%', opacity: 0.8 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0.8 }}
          transition={{ type: 'spring', stiffness: 380, damping: 35 }}
          className="relative z-10 w-full max-w-2xl h-full sm:rounded-[28px] ios-glass shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="ios-iridescent-line h-[3px] w-full shrink-0" />

          {/* Inspector Header */}
          <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-[#007AFF]/12 border border-[#007AFF]/25 font-mono text-[12px] font-bold text-gradient-ocean">
                {task.issueKey}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] font-mono text-[11px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                {task.storyPoints} pt
              </span>
              <span className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] font-mono">
                {formatMinutesHuman(task.loggedMinutes)} / {formatMinutesHuman(task.estimatedMinutes)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onStartFocus(task._id)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#34C759] hover:bg-[#28B84C] text-[12px] font-semibold text-white shadow-xs cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Focus</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTask(task._id);
                  onClose();
                }}
                title="Delete task"
                className="p-2 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div>
              <h2 className="font-display text-[23px] font-extrabold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-[-0.03em] leading-snug">
                {task.title}
              </h2>
              {task.description && (
                <p className="mt-2.5 text-[14px] text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
                  {task.description}
                </p>
              )}
            </div>

            {/* 1-Tap iOS Pipeline Status Stepper */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#86868B]">
                1-Tap Pipeline Stage
              </div>
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                {STEPPER_STATUSES.map((st) => {
                  const meta = TASK_STATUS_META[st];
                  const active = task.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        onUpdateTask(task._id, {
                          status: st,
                          ...(st !== 'blocked' ? { isBlocked: false } : {}),
                        })
                      }
                      className={`py-1.5 px-2 rounded-full text-[11px] font-semibold transition-all cursor-pointer truncate ${
                        active
                          ? 'bg-white dark:bg-[#2C2C2E] shadow-xs text-[#1D1D1F] dark:text-white'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full mr-1.5"
                        style={{ backgroundColor: meta.color }}
                      />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Blocker Alert / Controls */}
            {task.isBlocked ? (
              <div className="p-4 rounded-[20px] bg-[#FF3B30]/10 border border-[#FF3B30]/25 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#D70015] dark:text-[#FF453A]">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Blocker Active</span>
                  </div>
                  <p className="text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7]">{task.blockerReason}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTask(task._id, {
                      status: 'in_progress',
                      isBlocked: false,
                      blockerReason: '',
                    })
                  }
                  className="px-3.5 py-1.5 rounded-full bg-[#34C759] hover:bg-[#28B84C] text-[12px] font-semibold text-white shrink-0 cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Resolve Blocker</span>
                </button>
              </div>
            ) : (
              <div>
                {!showBlockerInput ? (
                  <button
                    type="button"
                    onClick={() => setShowBlockerInput(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FF3B30]/10 hover:bg-[#FF3B30]/18 border border-[#FF3B30]/20 text-[12px] font-semibold text-[#D70015] dark:text-[#FF453A] cursor-pointer transition-colors"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Flag Blocker to Team Lead</span>
                  </button>
                ) : (
                  <form onSubmit={handleRaiseBlocker} className="flex gap-2">
                    <input
                      type="text"
                      value={blockerText}
                      onChange={(e) => setBlockerText(e.target.value)}
                      placeholder="Describe what's blocking you (e.g., missing Vault secret, API schema)..."
                      className="ios-input flex-1 px-3.5 py-2 rounded-full text-[12px]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-full bg-[#FF3B30] hover:bg-[#E0352B] text-[12px] font-semibold text-white cursor-pointer"
                    >
                      Escalate
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBlockerInput(false)}
                      className="px-3 py-2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Metadata Controls */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-[20px] ios-grouped">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#86868B] mb-1.5">
                  Status
                </label>
                <select
                  value={task.status}
                  onChange={(e) => onUpdateTask(task._id, { status: e.target.value as TaskStatus })}
                  className="ios-input w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium"
                >
                  {Object.entries(TASK_STATUS_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#86868B] mb-1.5">
                  Priority
                </label>
                <select
                  value={task.priority}
                  onChange={(e) => onUpdateTask(task._id, { priority: e.target.value as TaskPriority })}
                  className="ios-input w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium"
                >
                  {Object.entries(PRIORITY_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#86868B] mb-1.5">
                  Assignee
                </label>
                <select
                  value={task.assigneeId?._id || ''}
                  onChange={(e) => onUpdateTask(task._id, { assigneeId: e.target.value || null })}
                  className="ios-input w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#86868B] mb-1.5">
                  PR / CI Status
                </label>
                <select
                  value={task.prStatus}
                  onChange={(e) => onUpdateTask(task._id, { prStatus: e.target.value as PrStatus })}
                  className="ios-input w-full px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium"
                >
                  {Object.entries(PR_STATUS_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Git Branch & PR Info */}
            <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-[16px] ios-grouped text-[12px]">
              <div className="flex items-center gap-2 text-[#1D1D1F] dark:text-[#F5F5F7]">
                <GitBranch className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                <code className="font-mono text-[12px]">{task.gitBranch || 'No branch linked'}</code>
              </div>
              {task.prUrl && (
                <a
                  href={task.prUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex items-center gap-1.5 font-semibold text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                >
                  <GitPullRequest className="w-3.5 h-3.5" />
                  <span>View Pull Request</span>
                </a>
              )}
            </div>

            {/* Subtasks Checklist with Progress Bar */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Implementation Checklist ({completedSubs}/{task.subtasks.length})
                </div>
                {task.subtasks.length > 0 && (
                  <span className="font-mono text-[11px] font-bold text-gradient-emerald">
                    {subPct}%
                  </span>
                )}
              </div>
              {task.subtasks.length > 0 && (
                <div className="h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#34C759] to-[#007AFF] transition-all duration-300"
                    style={{ width: `${subPct}%` }}
                  />
                </div>
              )}
              <div className="space-y-2">
                {task.subtasks.map((sub, idx) => (
                  <label
                    key={sub._id || idx}
                    className="ios-card flex items-center gap-3 p-3 rounded-[14px] cursor-pointer text-[13px]"
                  >
                    <input
                      type="checkbox"
                      checked={sub.completed}
                      onChange={() => handleToggleSubtask(idx)}
                      className="rounded accent-[#007AFF] w-4 h-4"
                    />
                    <span
                      className={
                        sub.completed
                          ? 'line-through text-[#86868B]'
                          : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                      }
                    >
                      {sub.title}
                    </span>
                  </label>
                ))}
              </div>
              <form onSubmit={handleAddSubtask} className="flex gap-2">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Add engineering subtask..."
                  className="ios-input flex-1 px-3.5 py-2 rounded-full text-[12px] placeholder:text-[#86868B]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] hover:bg-black/[0.1] dark:hover:bg-white/[0.16] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </div>

            {/* Comments / Engineering Discussion */}
            <div className="space-y-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
              <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Engineering Thread ({task.comments.length})
              </div>
              <div className="space-y-2.5">
                {task.comments.map((c) => (
                  <div
                    key={c._id}
                    className="ios-card p-3.5 rounded-[16px] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#007AFF]/15 text-[#0071E3] dark:text-[#0A84FF] text-[9px] font-bold flex items-center justify-center">
                          {getInitials(c.authorName)}
                        </span>
                        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {c.authorName}
                        </span>
                        {c.authorRole === 'team_lead' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF] font-semibold text-[9px]">
                            TL
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[#86868B]">{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed pl-7">
                      {c.body}
                    </p>
                  </div>
                ))}
              </div>

              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write an update, PR note, or @mention..."
                  className="ios-input flex-1 px-4 py-2.5 rounded-full text-[13px] placeholder:text-[#86868B]"
                />
                <button
                  type="submit"
                  className="ios-btn-primary px-4 py-2.5 rounded-full text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </form>
            </div>
          </div>
        </motion.aside>
      </div>
    </AnimatePresence>
  );
};
