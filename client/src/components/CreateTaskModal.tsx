import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Plus, Sparkles, Wand2, X } from 'lucide-react';
import { api } from '../lib/api';
import { Project, Subtask, TaskCategory, TaskPriority, TaskStatus, User } from '../types';

interface CreateTaskModalProps {
  open: boolean;
  defaultStatus?: TaskStatus;
  projects: Project[];
  users: User[];
  onClose: () => void;
  onCreate: (payload: {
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
  }) => Promise<void>;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  open,
  defaultStatus = 'todo',
  projects,
  users,
  onClose,
  onCreate,
}) => {
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?._id || '');
  const [assigneeId, setAssigneeId] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [category, setCategory] = useState<TaskCategory>('feature');
  const [storyPoints, setStoryPoints] = useState(3);
  const [estimatedMinutes, setEstimatedMinutes] = useState(240);
  const [gitBranch, setGitBranch] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Synchronize defaultStatus and initial project stream whenever modal opens
  useEffect(() => {
    if (open) {
      setStatus(defaultStatus);
      setAiNote(null);
      if (!projectId && projects[0]?._id) {
        setProjectId(projects[0]._id);
      }
    }
  }, [open, defaultStatus, projects, projectId]);

  if (!open) return null;

  const activeProjectId = projectId || projects[0]?._id || '';

  const handleAutoArchitect = async () => {
    const query = aiPrompt.trim() || title.trim();
    if (query.length < 6) {
      setAiNote('Type at least 6 characters above or in Title to auto-architect specs.');
      return;
    }
    setAiLoading(true);
    setAiNote(null);
    try {
      const res = await api.architectTicket(query);
      setTitle(res.draft.title);
      setDescription(res.draft.description);
      setCategory(res.draft.category);
      setPriority(res.draft.priority);
      setStoryPoints(res.draft.storyPoints);
      setEstimatedMinutes(res.draft.estimatedMinutes);
      setGitBranch(res.draft.gitBranch);
      if (res.draft.projectId) setProjectId(res.draft.projectId);
      if (res.draft.assigneeId) setAssigneeId(res.draft.assigneeId);
      setSubtasks(res.draft.subtasks || []);
      const top = res.recommendedAssignees[0];
      setAiNote(
        top
          ? `Matched ${top.name} (${top.fitScore}% fit · ${top.reason}) + ${res.draft.subtasks.length} subtasks`
          : `Architected ${res.draft.subtasks.length} acceptance subtasks`
      );
    } catch (err) {
      setAiNote(err instanceof Error ? err.message : 'Unable to auto-fill right now');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !activeProjectId) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim(),
        projectId: activeProjectId,
        assigneeId: assigneeId || null,
        status,
        priority,
        category,
        storyPoints,
        estimatedMinutes,
        gitBranch: gitBranch.trim(),
        subtasks: subtasks.length > 0 ? subtasks : undefined,
      });
      setTitle('');
      setDescription('');
      setGitBranch('');
      setAiPrompt('');
      setSubtasks([]);
      setAiNote(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/30 dark:bg-black/65 backdrop-blur-md" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-[28px] ios-glass p-6 md:p-7 shadow-2xl space-y-5"
      >
        <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[19px] font-bold tracking-tight text-gradient-apple">
            Create Engineering Ticket
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline AI Ticket Auto-Architect */}
        <div className="p-3 rounded-[18px] bg-gradient-to-r from-[#5856D6]/10 via-[#AF52DE]/10 to-[#007AFF]/10 border border-[#AF52DE]/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-gradient-royal">
              <Sparkles className="w-3.5 h-3.5 text-[#AF52DE]" />
              AI Auto-Architect (Optional)
            </span>
            <span className="text-[10px] font-mono text-[#86868B]">Specs · Points · Owner</span>
          </div>
          <div className="flex gap-2">
            <input
              id="create-task-ai-prompt"
              name="aiPrompt"
              aria-label="AI Auto-Architect description"
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g., Fix JWT refresh 401 bug & add rate limit tests"
              className="ios-input flex-1 px-3 py-1.5 rounded-[12px] text-[12px] placeholder:text-[#86868B]"
            />
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleAutoArchitect}
              className="px-3 py-1.5 rounded-[12px] bg-[#5856D6] hover:bg-[#4947C4] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              <span>Auto-Fill</span>
            </button>
          </div>
          {aiNote && (
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-medium text-[#5856D6] dark:text-[#BF5AF2]">
              <span>{aiNote}</span>
              {subtasks.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#34C759]/14 text-[#1B8A3A] dark:text-[#30D158] font-mono text-[10px] font-bold">
                  +{subtasks.length} Subtasks
                </span>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="create-task-title" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Ticket Title
            </label>
            <input
              id="create-task-title"
              name="title"
              autoFocus
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Add Redis cache invalidation on sprint update"
              className="ios-input w-full px-3.5 py-2.5 rounded-[14px] text-[14px] placeholder:text-[#86868B]"
            />
          </div>

          <div>
            <label htmlFor="create-task-desc" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Technical Specs / Notes
            </label>
            <textarea
              id="create-task-desc"
              name="description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria, API contracts, edge cases..."
              className="ios-input w-full px-3.5 py-2.5 rounded-[14px] text-[13px] placeholder:text-[#86868B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-task-project" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Project Stream
              </label>
              <select
                id="create-task-project"
                name="projectId"
                value={activeProjectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px]"
              >
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.key} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="create-task-assignee" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Assignee
              </label>
              <select
                id="create-task-assignee"
                name="assigneeId"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px]"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.department})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
              Priority
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: 'urgent', label: 'Urgent', cls: 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/30' },
                  { id: 'high', label: 'High', cls: 'bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A] border-[#FF9500]/30' },
                  { id: 'medium', label: 'Medium', cls: 'bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/30' },
                  { id: 'low', label: 'Low', cls: 'bg-black/[0.06] dark:bg-white/[0.1] text-[#1D1D1F] dark:text-white border-black/15 dark:border-white/15' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPriority(p.id)}
                  className={`py-1.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                    priority === p.id
                      ? p.cls
                      : 'ios-grouped text-[#6E6E73] dark:text-[#A1A1A6]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="create-task-status" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Status
              </label>
              <select
                id="create-task-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px]"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div>
              <label htmlFor="create-task-category" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Category
              </label>
              <select
                id="create-task-category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px]"
              >
                <option value="feature">Feature</option>
                <option value="bug">Bug</option>
                <option value="tech_debt">Tech Debt</option>
                <option value="infra">Infra</option>
                <option value="security">Security</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="create-task-points" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Points
              </label>
              <select
                id="create-task-points"
                name="storyPoints"
                value={storyPoints}
                onChange={(e) => setStoryPoints(Number(e.target.value))}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px]"
              >
                {[1, 2, 3, 5, 8, 13].map((pt) => (
                  <option key={pt} value={pt}>
                    {pt} pt
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="create-task-estimate" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Estimate (min)
              </label>
              <input
                id="create-task-estimate"
                name="estimatedMinutes"
                type="number"
                min={15}
                step={15}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px]"
              />
            </div>
            <div>
              <label htmlFor="create-task-branch" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                Git Branch
              </label>
              <input
                id="create-task-branch"
                name="gitBranch"
                type="text"
                value={gitBranch}
                onChange={(e) => setGitBranch(e.target.value)}
                placeholder="auto-generated"
                className="ios-input w-full px-3 py-2 rounded-[12px] text-[12px] font-mono placeholder:text-[#86868B]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="ios-btn-primary px-5 py-2 rounded-full text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Creating...' : 'Create Ticket'}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
