import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  Scale,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Wand2,
  Zap,
} from 'lucide-react';
import { api } from '../lib/api';
import { getInitials, PRIORITY_META } from '../lib/format';
import {
  ArchitectTicketResponse,
  BlockerTriageResponse,
  SprintBriefResponse,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  Subtask,
} from '../types';
import { SpotlightCard } from './SpotlightCard';

interface IntelligenceCopilotViewProps {
  brief: SprintBriefResponse | null;
  onRefreshBrief: () => Promise<void>;
  onInspectTaskById: (taskId: string) => void;
  onAssignTask: (taskId: string, assigneeId: string, label?: string) => Promise<void>;
  onCreateArchitectedTask: (payload: {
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
  onSendNudge: (targetUserId: string, message: string, issueKey?: string) => Promise<void>;
}

const FORECAST_STYLE: Record<
  SprintBriefResponse['forecast']['status'],
  { label: string; cls: string; ring: string; grad: string }
> = {
  on_track: {
    label: 'On Track',
    cls: 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25',
    ring: '#34C759',
    grad: 'text-gradient-emerald',
  },
  at_risk: {
    label: 'At Risk',
    cls: 'bg-[#FF9500]/14 text-[#B25E00] dark:text-[#FF9F0A] border-[#FF9500]/30',
    ring: '#FF9500',
    grad: 'text-gradient-sunset',
  },
  critical: {
    label: 'Critical Drag',
    cls: 'bg-[#FF3B30]/14 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/30',
    ring: '#FF3B30',
    grad: 'text-gradient-sunset',
  },
};

const PROMPT_PRESETS = [
  'Fix urgent JWT token rotation race condition causing 401 loops on mobile Safari and add tests',
  'Build Redis rate limiter middleware for public API routes with Prometheus latency metrics',
  'Upgrade React Kanban drag accessibility and keyboard card reordering',
];

export const IntelligenceCopilotView: React.FC<IntelligenceCopilotViewProps> = ({
  brief,
  onRefreshBrief,
  onInspectTaskById,
  onAssignTask,
  onCreateArchitectedTask,
  onSendNudge,
}) => {
  const [prompt, setPrompt] = useState('');
  const [architectLoading, setArchitectLoading] = useState(false);
  const [archResult, setArchResult] = useState<ArchitectTicketResponse | null>(null);
  const [archError, setArchError] = useState<string | null>(null);
  const [creatingTicket, setCreatingTicket] = useState(false);

  const [copiedDigest, setCopiedDigest] = useState(false);
  const [showDigestPreview, setShowDigestPreview] = useState(false);
  const [triageByTask, setTriageByTask] = useState<Record<string, BlockerTriageResponse>>({});
  const [triageLoadingId, setTriageLoadingId] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const handleArchitect = async (overridePrompt?: string) => {
    const input = (overridePrompt ?? prompt).trim();
    if (input.length < 6) {
      setArchError('Enter at least 6 characters describing the engineering task.');
      return;
    }
    if (overridePrompt) setPrompt(overridePrompt);
    setArchError(null);
    setArchitectLoading(true);
    try {
      const res = await api.architectTicket(input);
      setArchResult(res);
    } catch (err) {
      setArchError(err instanceof Error ? err.message : 'Unable to architect ticket');
    } finally {
      setArchitectLoading(false);
    }
  };

  const handleCreateFromArchitect = async () => {
    if (!archResult || !archResult.draft.projectId) return;
    setCreatingTicket(true);
    try {
      const { draft } = archResult;
      await onCreateArchitectedTask({
        title: draft.title,
        description: draft.description,
        projectId: draft.projectId,
        assigneeId: draft.assigneeId || null,
        status: 'todo',
        priority: draft.priority,
        category: draft.category,
        storyPoints: draft.storyPoints,
        estimatedMinutes: draft.estimatedMinutes,
        gitBranch: draft.gitBranch,
        subtasks: draft.subtasks,
      });
      setArchResult(null);
      setPrompt('');
      await onRefreshBrief();
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleTriage = async (taskId: string) => {
    if (triageByTask[taskId]) {
      setTriageByTask((prev) => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
      return;
    }
    setTriageLoadingId(taskId);
    try {
      const res = await api.triageBlocker(taskId);
      setTriageByTask((prev) => ({ ...prev, [taskId]: res }));
    } finally {
      setTriageLoadingId(null);
    }
  };

  const handleQuickAssign = async (taskId: string, userId: string, name: string) => {
    setBusyTaskId(taskId);
    try {
      await onAssignTask(taskId, userId, name);
      await onRefreshBrief();
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleCopyDigest = async () => {
    if (!brief?.executiveDigestMarkdown) return;
    await navigator.clipboard.writeText(brief.executiveDigestMarkdown);
    setCopiedDigest(true);
    setTimeout(() => setCopiedDigest(false), 2200);
  };

  if (!brief) {
    return (
      <div className="p-6 max-w-[1480px] mx-auto space-y-5">
        <div className="h-36 rounded-[28px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-72 rounded-[26px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse" />
          <div className="h-72 rounded-[26px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse" />
        </div>
      </div>
    );
  }

  const { forecast, atRiskTasks, rebalanceSuggestions, squadBalance } = brief;
  const fMeta = FORECAST_STYLE[forecast.status];
  const r = 34;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (Math.max(8, forecast.healthScore) / 100) * circ;

  return (
    <div className="p-4 md:p-6 max-w-[1480px] mx-auto space-y-6 pb-24 md:pb-10">
      {/* Top Executive Sprint Forecast Hero */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden ios-glass rounded-[28px] p-5 md:p-6 space-y-4"
      >
        <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg width="80" height="80" className="-rotate-90">
                <circle
                  cx="40"
                  cy="40"
                  r={r}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-black/[0.06] dark:text-white/[0.1]"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={r}
                  fill="none"
                  stroke={fMeta.ring}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-[19px] font-extrabold text-[#1D1D1F] dark:text-[#F5F5F7] leading-none">
                  {forecast.healthScore}
                </span>
                <span className="text-[9px] font-mono text-[#86868B]">HEALTH</span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-gradient-royal">
                  <Sparkles className="w-3.5 h-3.5 text-[#AF52DE]" />
                  Engineering Intelligence Forecast
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${fMeta.cls}`}>
                  {fMeta.label}
                </span>
              </div>
              <h2 className="font-display text-[17px] md:text-[20px] font-extrabold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] leading-snug">
                {forecast.headline}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                <span>
                  Projected Delivery:{' '}
                  <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {forecast.projectedCompletionPct}%
                  </strong>
                </span>
                <span>
                  Shipped:{' '}
                  <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {forecast.completedPoints}/{forecast.totalPoints} pts
                  </strong>
                </span>
                <span>
                  Blocker Drag:{' '}
                  <strong className="text-[#D70015] dark:text-[#FF453A]">{forecast.blockerDragHours}h</strong>
                </span>
                <span>
                  CI Failing:{' '}
                  <strong className="text-[#B25E00] dark:text-[#FF9F0A]">{forecast.ciFailingCount} PRs</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowDigestPreview((v) => !v)}
              className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-[#2C2C2E] flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
              <span>{showDigestPreview ? 'Hide Brief' : 'Preview Digest'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyDigest}
              className="ios-btn-primary px-4 py-2 rounded-full text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedDigest ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
              <span>{copiedDigest ? 'Copied Executive Digest' : 'Copy Executive Digest'}</span>
            </button>
          </div>
        </div>

        {showDigestPreview && (
          <pre className="p-4 rounded-[18px] ios-grouped text-[11px] font-mono text-[#1D1D1F] dark:text-[#E5E5EA] whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {brief.executiveDigestMarkdown}
          </pre>
        )}
      </motion.div>

      {/* Main 2-Column Cockpit: AI Ticket Architect + Risk Radar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: AI Ticket Architect Studio (5 cols) */}
        <SpotlightCard className="xl:col-span-5 ios-card rounded-[26px] p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#5856D6] to-[#AF52DE] flex items-center justify-center text-white shadow-xs">
                <Wand2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-[16px] font-bold text-gradient-royal">
                  AI Ticket Architect
                </h3>
                <p className="text-[11px] text-[#86868B]">
                  Natural language to structured specs, subtasks &amp; optimal owner
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#AF52DE]/12 text-[#8944AB] dark:text-[#BF5AF2] text-[10px] font-bold whitespace-nowrap shrink-0">
              AUTO-ASSIGN
            </span>
          </div>

          <div className="space-y-2.5">
            <textarea
              id="ai-ticket-architect-prompt"
              name="architectPrompt"
              aria-label="Describe a bug, security fix, or feature in plain English"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe a bug, security fix, or feature in plain English..."
              className="ios-input w-full px-3.5 py-2.5 rounded-[16px] text-[13px] placeholder:text-[#86868B]"
            />

            <div className="flex flex-wrap gap-1.5">
              {PROMPT_PRESETS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleArchitect(sample)}
                  className="px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-[#007AFF]/12 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#0071E3] dark:hover:text-[#0A84FF] transition-colors cursor-pointer truncate max-w-full"
                >
                  ✦ {sample.slice(0, 42)}...
                </button>
              ))}
            </div>

            {archError && (
              <div className="text-[12px] text-[#D70015] dark:text-[#FF453A] font-medium">{archError}</div>
            )}

            <button
              type="button"
              disabled={architectLoading}
              onClick={() => handleArchitect()}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#5856D6] via-[#AF52DE] to-[#007AFF] text-white text-[13px] font-semibold shadow-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {architectLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
              <span>{architectLoading ? 'Architecting Specs...' : 'Architect Ticket & Match Engineer'}</span>
            </button>
          </div>

          {archResult && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-[20px] ios-grouped space-y-3.5 border border-[#AF52DE]/25"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]">
                      {archResult.draft.projectKey || 'STREAM'}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A]">
                      {archResult.draft.priority}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#AF52DE]/12 text-[#8944AB] dark:text-[#BF5AF2]">
                      {archResult.draft.category.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] font-mono text-[#86868B]">
                      {archResult.draft.storyPoints} pt · {Math.round(archResult.draft.estimatedMinutes / 60 * 10) / 10}h
                    </span>
                  </div>
                  <h4 className="font-semibold text-[14px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {archResult.draft.title}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
                <GitBranch className="w-3.5 h-3.5 text-[#0071E3]" />
                <span className="truncate">{archResult.draft.gitBranch}</span>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#86868B]">
                  Generated Acceptance Checklist
                </div>
                {archResult.draft.subtasks.map((st, i) => (
                  <div key={i} className="flex items-center gap-2 text-[12px] text-[#1D1D1F] dark:text-[#E5E5EA]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759] shrink-0" />
                    <span>{st.title}</span>
                  </div>
                ))}
              </div>

              {archResult.recommendedAssignees[0] && (
                <div className="p-3 rounded-[14px] bg-white/80 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: archResult.recommendedAssignees[0].avatarColor }}
                    >
                      {getInitials(archResult.recommendedAssignees[0].name)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        Best Match: {archResult.recommendedAssignees[0].name}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                        {archResult.recommendedAssignees[0].reason}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#34C759]/14 text-[#1B8A3A] dark:text-[#30D158] font-mono text-[11px] font-bold shrink-0">
                    {archResult.recommendedAssignees[0].fitScore}% fit
                  </span>
                </div>
              )}

              <button
                type="button"
                disabled={creatingTicket || !archResult.draft.projectId}
                onClick={handleCreateFromArchitect}
                className="ios-btn-primary w-full py-2.5 rounded-full text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Zap className="w-4 h-4" />
                <span>{creatingTicket ? 'Shipping to Board...' : 'Create & Assign Ticket on Sprint Board'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </SpotlightCard>

        {/* Right: Delivery Risk Radar & 1-Click Blocker Triage (7 cols) */}
        <div className="xl:col-span-7 ios-card rounded-[26px] p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF3B30] dark:text-[#FF453A]" />
              <h3 className="font-display text-[16px] font-bold text-gradient-sunset">
                Delivery Risk Radar ({atRiskTasks.length})
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#86868B]">
              Ranked by Blocker Drag, CI Failures &amp; Overrun
            </span>
          </div>

          {atRiskTasks.length === 0 ? (
            <div className="p-8 rounded-[20px] ios-grouped text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#34C759] mx-auto" />
              <div className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Zero High-Risk Tickets Detected
              </div>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                All urgent tickets are assigned and passing CI checks cleanly.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {atRiskTasks.map((item) => {
                const pMeta = PRIORITY_META[item.priority];
                const triage = triageByTask[item.taskId];
                const canAutoAssign =
                  item.bestFitAssignee && item.assignee?._id !== item.bestFitAssignee.userId;

                return (
                  <div
                    key={item.taskId}
                    className="p-4 rounded-[20px] ios-grouped space-y-3 border border-black/[0.05] dark:border-white/[0.08]"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                              item.riskLevel === 'critical'
                                ? 'bg-[#FF3B30]/14 text-[#D70015] dark:text-[#FF453A]'
                                : 'bg-[#FF9500]/14 text-[#B25E00] dark:text-[#FF9F0A]'
                            }`}
                          >
                            RISK {item.riskScore}
                          </span>
                          <span className="font-mono text-[12px] font-bold text-[#0071E3] dark:text-[#0A84FF]">
                            {item.issueKey}
                          </span>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${pMeta.badgeClass}`}>
                            {pMeta.label}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectTaskById(item.taskId)}
                          className="text-left text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#0071E3] dark:hover:text-[#0A84FF] cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {item.reasons.map((rs, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]"
                            >
                              • {rs}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTriage(item.taskId)}
                          disabled={triageLoadingId === item.taskId}
                          className="px-3 py-1.5 rounded-full bg-[#AF52DE]/12 hover:bg-[#AF52DE]/20 text-[#8944AB] dark:text-[#BF5AF2] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {triageLoadingId === item.taskId ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          <span>{triage ? 'Hide Plan' : 'AI Triage'}</span>
                        </button>
                        {canAutoAssign && item.bestFitAssignee && (
                          <button
                            type="button"
                            disabled={busyTaskId === item.taskId}
                            onClick={() =>
                              handleQuickAssign(
                                item.taskId,
                                item.bestFitAssignee!.userId,
                                item.bestFitAssignee!.name
                              )
                            }
                            className="px-3 py-1.5 rounded-full bg-[#34C759] hover:bg-[#28B84C] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>Assign {item.bestFitAssignee.name.split(' ')[0]}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#FF9500] shrink-0" />
                      <span>{item.recommendedAction}</span>
                    </div>

                    {triage && (
                      <div className="p-3.5 rounded-[16px] bg-white/85 dark:bg-black/30 border border-[#AF52DE]/25 space-y-2.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#8944AB] dark:text-[#BF5AF2]">
                          AI Triage Playbook · {triage.targetDepartment} Squad
                        </div>
                        <ol className="space-y-1 text-[12px] text-[#1D1D1F] dark:text-[#E5E5EA] list-decimal list-inside">
                          {triage.triageSteps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                        {triage.suggestedPair[0] && (
                          <div className="flex items-center justify-between flex-wrap gap-2 pt-1.5 border-t border-black/[0.06] dark:border-white/[0.08]">
                            <span className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                              Suggested pair: <strong>{triage.suggestedPair[0].name}</strong> (
                              {triage.suggestedPair[0].fitScore}% fit)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onSendNudge(
                                  triage.suggestedPair[0].userId,
                                  triage.suggestedPingMessage,
                                  triage.issueKey
                                )
                              }
                              className="px-3 py-1 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>Ping {triage.suggestedPair[0].name.split(' ')[0]}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Smart Rebalance & Squad Capacity Balance */}
      <div className="ios-card rounded-[26px] p-5 md:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            <h3 className="font-display text-[16px] font-bold text-gradient-ocean">
              Smart Workload Rebalance &amp; Squad Capacity Matrix
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#86868B]">
            {rebalanceSuggestions.length} rebalance recommendation(s)
          </span>
        </div>

        {rebalanceSuggestions.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {rebalanceSuggestions.map((sug) => (
              <div
                key={sug.taskId}
                className="p-4 rounded-[18px] bg-[#007AFF]/[0.07] dark:bg-[#0A84FF]/[0.12] border border-[#007AFF]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#0071E3] dark:text-[#0A84FF]">
                      {sug.issueKey}
                    </span>
                    <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                      {sug.taskTitle}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">{sug.rationale}</p>
                </div>
                <button
                  type="button"
                  disabled={busyTaskId === sug.taskId}
                  onClick={() => handleQuickAssign(sug.taskId, sug.toUser.userId, sug.toUser.name)}
                  className="ios-btn-primary px-3.5 py-1.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                >
                  Reassign → {sug.toUser.name.split(' ')[0]}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {squadBalance.map((m) => (
            <div key={m.userId} className="ios-grouped p-4 rounded-[18px] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {getInitials(m.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                      {m.name}
                    </div>
                    <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                      {m.department} · {m.activeTasks} active
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                    m.band === 'overloaded'
                      ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]'
                      : m.band === 'optimal'
                      ? 'bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]'
                      : 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158]'
                  }`}
                >
                  {m.utilizationPct}% load
                </span>
              </div>

              <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    m.band === 'overloaded'
                      ? 'bg-[#FF3B30]'
                      : m.band === 'optimal'
                      ? 'bg-[#007AFF]'
                      : 'bg-[#34C759]'
                  }`}
                  style={{ width: `${Math.min(100, m.utilizationPct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#86868B]">
                <span className="truncate">
                  <Layers className="w-3 h-3 inline mr-1" />
                  {m.skills.slice(0, 3).join(' · ') || m.department}
                </span>
                <span className="font-mono shrink-0">{m.assignedHours}h / {m.capacityHours}h</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
