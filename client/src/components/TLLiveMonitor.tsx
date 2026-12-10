import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  GitBranch,
  Play,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  formatDurationHMS,
  formatMinutesHuman,
  formatRelativeTime,
  getInitials,
  PRESENCE_META,
  PR_STATUS_META,
} from '../lib/format';
import { AppLang, UI_COPY } from '../lib/i18n';
import { ActivityLog, LiveMonitorData, MonitoredMember, SprintBriefResponse, Task, User } from '../types';
import { SpotlightCard } from './SpotlightCard';

interface TLLiveMonitorProps {
  monitorData: LiveMonitorData | null;
  activities: ActivityLog[];
  brief?: SprintBriefResponse | null;
  currentUser: User;
  lang: AppLang;
  onInspectTaskById: (taskId: string) => void;
  onResolveBlocker: (task: Task) => void;
  onNudgeMember: (member: MonitoredMember) => void;
  onStartFocusOnTask: (taskId: string) => void;
  onOpenCopilot?: () => void;
}

const LiveSessionClock: React.FC<{ startedAt: string }> = ({ startedAt }) => {
  const [sec, setSec] = useState(() =>
    Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
  );

  useEffect(() => {
    const tick = () =>
      setSec(Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  return <span className="font-mono tabular-nums">{formatDurationHMS(sec)}</span>;
};

const AppleActivityRing: React.FC<{
  pct: number;
  color: string;
  size?: number;
}> = ({ pct, color, size = 52 }) => {
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(4, Math.min(100, pct));
  const offset = circ - (clamped / 100) * circ;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-black/[0.06] dark:text-white/[0.1]"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
    </svg>
  );
};

const ConcentricTripleRings: React.FC<{
  workingPct: number;
  focusPct: number;
  sprintPct: number;
}> = ({ workingPct, focusPct, sprintPct }) => {
  const rings = [
    { r: 34, pct: workingPct, color: '#007AFF' },
    { r: 25, pct: focusPct, color: '#34C759' },
    { r: 16, pct: sprintPct, color: '#AF52DE' },
  ];
  return (
    <svg width="82" height="82" className="-rotate-90 shrink-0">
      {rings.map((ring) => {
        const circ = 2 * Math.PI * ring.r;
        const clamped = Math.max(8, Math.min(100, ring.pct));
        const offset = circ - (clamped / 100) * circ;
        return (
          <g key={ring.r}>
            <circle
              cx="41"
              cy="41"
              r={ring.r}
              fill="none"
              stroke="currentColor"
              strokeWidth="6.5"
              className="text-black/[0.06] dark:text-white/[0.1]"
            />
            <circle
              cx="41"
              cy="41"
              r={ring.r}
              fill="none"
              stroke={ring.color}
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </g>
        );
      })}
    </svg>
  );
};

export const TLLiveMonitor: React.FC<TLLiveMonitorProps> = ({
  monitorData,
  activities,
  brief,
  currentUser,
  lang,
  onInspectTaskById,
  onResolveBlocker,
  onNudgeMember,
  onStartFocusOnTask,
  onOpenCopilot,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'working' | 'blocked' | 'idle'>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [memberPage, setMemberPage] = useState<number>(1);
  const [feedFilter, setFeedFilter] = useState<'all' | 'timers' | 'blockers' | 'moves'>('all');
  const t = UI_COPY[lang];

  if (!monitorData) {
    return (
      <div className="p-5 md:p-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 max-w-[1480px] mx-auto">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-[24px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse"
          />
        ))}
      </div>
    );
  }

  const { summary, members, blockedTasks } = monitorData;

  const departments = Array.from(new Set(members.map((m) => m.department).filter(Boolean)));
  const searchLower = memberSearch.trim().toLowerCase();

  const filteredMembers = members.filter((m) => {
    if (deptFilter !== 'all' && m.department !== deptFilter) return false;
    if (filterMode === 'working' && !['deep_focus', 'active', 'in_review'].includes(m.presenceStatus)) return false;
    if (filterMode === 'blocked' && m.presenceStatus !== 'blocked') return false;
    if (filterMode === 'idle' && !['idle', 'offline'].includes(m.presenceStatus)) return false;
    if (searchLower) {
      const hay = `${m.name} ${m.title || ''} ${m.department || ''} ${m.currentTask?.issueKey || ''} ${m.currentTask?.title || ''}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const MEMBERS_PER_PAGE = 12;
  const totalMemberPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PER_PAGE));
  const safeMemberPage = Math.min(memberPage, totalMemberPages);
  const paginatedMembers = filteredMembers.slice(
    (safeMemberPage - 1) * MEMBERS_PER_PAGE,
    safeMemberPage * MEMBERS_PER_PAGE
  );
  const visibleDockMembers = members.slice(0, 10);
  const hiddenDockCount = Math.max(0, members.length - visibleDockMembers.length);

  const filteredActivities = activities.filter((act) => {
    if (feedFilter === 'timers') return act.action.includes('session');
    if (feedFilter === 'blockers') return act.action.includes('blocker');
    if (feedFilter === 'moves') return act.action === 'task_moved';
    return true;
  });

  const workingPct = summary.totalMembers > 0 ? Math.round((summary.workingNowCount / summary.totalMembers) * 100) : 0;
  const focusPct = summary.totalMembers > 0 ? Math.round((summary.deepFocusCount / summary.totalMembers) * 100) : 0;
  const totalTasks = members.reduce((s, m) => s + m.taskStats.total, 0);
  const doneTasks = members.reduce((s, m) => s + m.taskStats.done, 0);
  const sprintPctAll = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const healthScore = Math.max(
    40,
    Math.min(100, Math.round(workingPct * 0.45 + sprintPctAll * 0.45 + (blockedTasks.length === 0 ? 20 : 6)))
  );
  const idleMember = members.find((m) => m.presenceStatus === 'idle');

  const kpis = [
    {
      label: t.workingNow,
      value: `${summary.workingNowCount} / ${summary.totalMembers}`,
      hint: `${summary.activeTimersCount} active focus timers`,
      icon: Users,
      ringPct: workingPct,
      ringColor: '#007AFF',
      valueGradient: 'text-gradient-ocean',
      iconBox: 'bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]',
      glow: 'from-[#007AFF]/[0.09] to-transparent',
    },
    {
      label: t.deepFocus,
      value: summary.deepFocusCount,
      hint: `${summary.inReviewCount} in PR code review`,
      icon: Flame,
      ringPct: focusPct,
      ringColor: '#34C759',
      valueGradient: 'text-gradient-emerald',
      iconBox: 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158]',
      glow: 'from-[#34C759]/[0.09] to-transparent',
    },
    {
      label: t.openBlockers,
      value: summary.openBlockersCount,
      hint: summary.openBlockersCount > 0 ? 'Needs Team Lead attention' : 'All engineers unblocked',
      icon: ShieldAlert,
      ringPct: summary.openBlockersCount > 0 ? 100 : 12,
      ringColor: summary.openBlockersCount > 0 ? '#FF3B30' : '#34C759',
      valueGradient: summary.openBlockersCount > 0 ? 'text-gradient-sunset' : 'text-gradient-emerald',
      iconBox:
        summary.openBlockersCount > 0
          ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]'
          : 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158]',
      glow:
        summary.openBlockersCount > 0
          ? 'from-[#FF3B30]/[0.1] to-transparent'
          : 'from-[#34C759]/[0.07] to-transparent',
    },
    {
      label: t.loggedToday,
      value: formatMinutesHuman(summary.totalTodayMinutes),
      hint: `${summary.idleCount} idle / available`,
      icon: Clock,
      ringPct: Math.min(100, Math.round((summary.totalTodayMinutes / 1800) * 100)),
      ringColor: '#5856D6',
      valueGradient: 'text-gradient-royal',
      iconBox: 'bg-[#5856D6]/12 text-[#5856D6] dark:text-[#7D7AFF]',
      glow: 'from-[#5856D6]/[0.09] to-transparent',
    },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-[1480px] mx-auto pb-24 md:pb-8">
      {/* Executive Telemetry Panoramic Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden ios-glass rounded-[28px] p-5 md:p-6"
      >
        <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Concentric Apple Activity Rings */}
          <div className="lg:col-span-5 flex items-center gap-5">
            <ConcentricTripleRings
              workingPct={workingPct}
              focusPct={focusPct}
              sprintPct={sprintPctAll}
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-[17px] font-extrabold text-gradient-apple">
                  Executive Squad Telemetry
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] font-mono text-[10px] font-bold">
                  Health {healthScore}/100
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium">
                <span className="flex items-center gap-1 text-[#0071E3] dark:text-[#0A84FF]">
                  <span className="w-2 h-2 rounded-full bg-[#007AFF]" /> Active {workingPct}%
                </span>
                <span className="flex items-center gap-1 text-[#1B8A3A] dark:text-[#30D158]">
                  <span className="w-2 h-2 rounded-full bg-[#34C759]" /> Focus {focusPct}%
                </span>
                <span className="flex items-center gap-1 text-[#8944AB] dark:text-[#BF5AF2]">
                  <span className="w-2 h-2 rounded-full bg-[#AF52DE]" /> Shipped {sprintPctAll}%
                </span>
              </div>
              <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] flex flex-wrap items-center gap-2">
                <span>
                  {doneTasks}/{totalTasks} sprint tickets shipped
                </span>
                {blockedTasks[0] ? (
                  <button
                    type="button"
                    onClick={() => onInspectTaskById(blockedTasks[0]._id)}
                    className="text-[#D70015] dark:text-[#FF453A] font-semibold hover:underline cursor-pointer"
                  >
                    · Priority: Unblock {blockedTasks[0].issueKey} →
                  </button>
                ) : idleMember ? (
                  <span className="text-[#0071E3] dark:text-[#0A84FF] font-medium">
                    · {idleMember.name.split(' ')[0]} is available for pairing
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Live Squad Quick Presence Dock (capped for 100-user scale) */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t lg:border-t-0 lg:border-l border-black/[0.06] dark:border-white/[0.08] pt-4 lg:pt-0 lg:pl-6">
            <div className="flex flex-wrap items-center gap-2">
              {visibleDockMembers.map((m) => {
                const meta = PRESENCE_META[m.presenceStatus] || PRESENCE_META.active;
                return (
                  <button
                    key={m._id}
                    type="button"
                    onClick={() => m.currentTask && onInspectTaskById(m.currentTask._id)}
                    title={`${m.name} — ${meta.label}`}
                    className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-white/85 dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08] hover:scale-[1.04] transition-transform cursor-pointer shadow-2xs"
                  >
                    <span
                      className="w-6 h-6 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
                      style={{ backgroundColor: m.avatarColor }}
                    >
                      {getInitials(m.name)}
                    </span>
                    <span className="text-[11px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {m.name.split(' ')[0]}
                    </span>
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                  </button>
                );
              })}
              {hiddenDockCount > 0 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#007AFF]/10 text-[#0071E3] dark:text-[#64D2FF] text-[11px] font-semibold border border-[#007AFF]/20">
                  +{hiddenDockCount} more
                </span>
              )}
            </div>

            {/* Live Mini Pulse Sparkline */}
            <svg viewBox="0 0 120 38" className="w-28 h-9 shrink-0 hidden sm:block">
              <defs>
                <linearGradient id="execSpark" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#007AFF" />
                  <stop offset="55%" stopColor="#AF52DE" />
                  <stop offset="100%" stopColor="#34C759" />
                </linearGradient>
              </defs>
              <polyline
                fill="none"
                stroke="url(#execSpark)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,30 22,24 44,27 66,14 88,18 114,6"
              />
              <circle cx="114" cy="6" r="3.5" fill="#34C759" />
              <circle cx="114" cy="6" r="7" fill="#34C759" fillOpacity="0.22" />
            </svg>
          </div>
        </div>
      </motion.div>

      {/* AI Engineering Intelligence Quick Action Strip */}
      {brief && onOpenCopilot && (
        <div className="ios-card rounded-[22px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border border-[#5856D6]/20 bg-gradient-to-r from-[#5856D6]/[0.06] via-transparent to-[#007AFF]/[0.06]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#5856D6] to-[#AF52DE] flex items-center justify-center text-white shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gradient-royal">
                  AI Delivery Copilot
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#5856D6]/12 text-[#5856D6] dark:text-[#8E8DFF]">
                  {brief.atRiskTasks.length} risk(s) · {brief.forecast.projectedCompletionPct}% projected
                </span>
              </div>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                {brief.forecast.headline}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCopilot}
            className="px-3.5 py-1.5 rounded-full bg-[#5856D6] hover:bg-[#4947C4] text-white text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
          >
            Open AI Copilot →
          </button>
        </div>
      )}

      {/* Apple Bento KPI Widgets with Activity Rings & Spotlight Sheen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <SpotlightCard className="ios-card ios-card-interactive rounded-[24px] p-5 h-full">
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${kpi.glow}`} />
              <div className="relative z-10 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    {kpi.label}
                  </div>
                  <div className={`font-display mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] tabular-nums leading-none ${kpi.valueGradient}`}>
                    {kpi.value}
                  </div>
                  <div className="mt-2 text-[12px] text-[#86868B]">{kpi.hint}</div>
                </div>
                <div className="relative flex items-center justify-center shrink-0">
                  <AppleActivityRing pct={kpi.ringPct} color={kpi.ringColor} size={52} />
                  <div
                    className={`absolute w-8 h-8 rounded-full flex items-center justify-center ${kpi.iconBox}`}
                  >
                    <kpi.icon className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>
        ))}
      </div>

      {/* TL Blocker Escalation Strip */}
      {blockedTasks.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[24px] bg-[#FF3B30]/[0.07] dark:bg-[#FF453A]/[0.12] border border-[#FF3B30]/25 p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-[#D70015] dark:text-[#FF453A] text-[13px] font-semibold">
              <AlertTriangle className="w-4 h-4 animate-pulse" />
              <span>Blocker Escalation Queue ({blockedTasks.length})</span>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]">
              Team Lead Attention
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {blockedTasks.map((bt) => (
              <div
                key={bt._id}
                className="ios-card flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 rounded-[18px]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[12px] font-semibold text-[#D70015] dark:text-[#FF453A]">
                      {bt.issueKey}
                    </span>
                    <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                      {bt.title}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] line-clamp-2 leading-relaxed">
                    {bt.blockerReason || 'Waiting on external dependency or review'}
                  </p>
                  <div className="text-[11px] text-[#86868B]">
                    Owner:{' '}
                    <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {bt.assigneeId?.name || 'Unassigned'}
                    </span>
                    {bt.blockedAt && ` · Blocked ${formatRelativeTime(bt.blockedAt)}`}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onInspectTaskById(bt._id)}
                    className="px-3.5 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                  >
                    {t.inspect}
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveBlocker(bt)}
                    className="px-3.5 py-1.5 rounded-full bg-[#34C759] hover:bg-[#28B84C] text-[12px] font-semibold text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t.unblock}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Main Grid: Live Roster (8 cols) + Team Pulse Feed (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
              <h2 className="font-display text-[17px] font-bold tracking-tight text-gradient-ocean">
                {t.liveRoster}
              </h2>
              <span className="text-[12px] font-medium text-[#86868B]">({filteredMembers.length})</span>
            </div>

            {/* iOS Search + Segmented Filter + Squad Dropdown */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="monitor-member-search"
                  name="memberSearch"
                  type="search"
                  aria-label="Search roster members"
                  value={memberSearch}
                  onChange={(e) => {
                    setMemberSearch(e.target.value);
                    setMemberPage(1);
                  }}
                  placeholder="Search engineer or ticket..."
                  className="ios-input pl-8 pr-3 py-1.5 rounded-full text-[12px] w-44 sm:w-52"
                />
              </div>

              <select
                id="monitor-dept-filter"
                name="deptFilter"
                aria-label="Filter squad department"
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setMemberPage(1);
                }}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Squads</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-0.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.04] dark:border-white/[0.06]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'working', label: 'Working' },
                  { id: 'blocked', label: 'Blocked' },
                  { id: 'idle', label: 'Available' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterMode(tab.id);
                    setMemberPage(1);
                  }}
                  className={`relative px-3.5 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                    filterMode === tab.id
                      ? 'text-[#1D1D1F] dark:text-white font-semibold'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {filterMode === tab.id && (
                    <motion.span
                      layoutId="monitor-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#2C2C2E] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedMembers.map((member) => {
              const pMeta = PRESENCE_META[member.presenceStatus] || PRESENCE_META.active;
              const task = member.currentTask;
              const prMeta = task?.prStatus ? PR_STATUS_META[task.prStatus] : null;
              const isSelf = member._id === currentUser._id;
              const sprintPct =
                member.taskStats.total > 0
                  ? Math.round((member.taskStats.done / member.taskStats.total) * 100)
                  : 0;

              return (
                <motion.div
                  layout
                  key={member._id}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <SpotlightCard className="ios-card ios-card-interactive rounded-[24px] p-5 flex flex-col justify-between gap-4 h-full">
                    {/* Subtle Top Accent Ribbon */}
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-[3px] opacity-85"
                      style={{ backgroundColor: member.avatarColor }}
                    />

                    {/* Top Member Header */}
                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <div
                            className={`w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-xs ${pMeta.ringClass}`}
                            style={{ backgroundColor: member.avatarColor }}
                          >
                            {getInitials(member.name)}
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#1C1C1E] ${pMeta.dotClass}`}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                              {member.name}
                            </span>
                            {isSelf && (
                              <span className="text-[11px] font-medium text-[#86868B]">(You)</span>
                            )}
                            {member.role === 'team_lead' && (
                              <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]">
                                TL
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                            {member.title}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${pMeta.badgeClass}`}
                      >
                        {pMeta.label}
                      </span>
                    </div>

                    {/* Current Task / Active Focus Box */}
                    <div className="relative z-10 ios-grouped rounded-[16px] p-3.5 space-y-2">
                      {task ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onInspectTaskById(task._id)}
                              className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
                            >
                              <span className="font-mono text-[12px] font-bold text-gradient-ocean shrink-0">
                                {task.issueKey}
                              </span>
                              <span className="text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate group-hover:underline">
                                {task.title}
                              </span>
                            </button>

                            {member.activeSession?.startedAt && (
                              <div className="px-2.5 py-0.5 rounded-full bg-[#34C759]/14 border border-[#34C759]/25 text-[#1B8A3A] dark:text-[#30D158] text-[11px] font-semibold shrink-0 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] animate-pulse" />
                                <LiveSessionClock startedAt={member.activeSession.startedAt} />
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                            <div className="flex items-center gap-1.5 truncate">
                              <GitBranch className="w-3 h-3 text-[#86868B] shrink-0" />
                              <span className="font-mono truncate">{task.gitBranch || 'main'}</span>
                            </div>
                            {prMeta && task.prStatus !== 'none' && (
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${prMeta.className}`}
                              >
                                {prMeta.label}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="text-[12px] text-[#86868B] italic">
                          No active ticket pinned right now
                        </div>
                      )}

                      {member.currentNote && (
                        <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] border-t border-black/[0.06] dark:border-white/[0.06] pt-2 line-clamp-1">
                          “{member.currentNote}”
                        </div>
                      )}
                    </div>

                    {/* Skill Pills & Sprint Mini Progress */}
                    <div className="relative z-10 space-y-2.5">
                      {member.skills && member.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {member.skills.slice(0, 3).map((sk) => (
                            <span
                              key={sk}
                              className="px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-[10px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        <div className="flex items-center gap-3 font-mono">
                          <span>Today: {formatMinutesHuman(member.todayLoggedMinutes)}</span>
                          <span>
                            {member.taskStats.done}/{member.taskStats.total} done
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {task && isSelf && !member.activeSession && (
                            <button
                              type="button"
                              onClick={() => onStartFocusOnTask(task._id)}
                              className="px-3 py-1 rounded-full bg-[#34C759]/14 hover:bg-[#34C759]/22 text-[#1B8A3A] dark:text-[#30D158] border border-[#34C759]/25 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>{t.focus}</span>
                            </button>
                          )}
                          {currentUser.role === 'team_lead' && !isSelf && (
                            <button
                              type="button"
                              onClick={() => onNudgeMember(member)}
                              className="px-3 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.09] hover:bg-[#007AFF]/12 text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#0071E3] dark:hover:text-[#0A84FF] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <BellRing className="w-3 h-3 text-[#0071E3] dark:text-[#0A84FF]" />
                              <span>{t.ping}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(8, sprintPct)}%`,
                            backgroundColor: member.avatarColor,
                          }}
                        />
                      </div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </div>

          {totalMemberPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                Showing {(safeMemberPage - 1) * MEMBERS_PER_PAGE + 1}–
                {Math.min(safeMemberPage * MEMBERS_PER_PAGE, filteredMembers.length)} of {filteredMembers.length} engineers
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeMemberPage <= 1}
                  onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-[12px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
                  {safeMemberPage}/{totalMemberPages}
                </span>
                <button
                  type="button"
                  disabled={safeMemberPage >= totalMemberPages}
                  onClick={() => setMemberPage((p) => Math.min(totalMemberPages, p + 1))}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Telemetry Activity Feed */}
        <div className="xl:col-span-4 ios-card rounded-[24px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#34C759]" />
              <h2 className="font-display text-[16px] font-bold tracking-tight text-gradient-emerald">
                {t.teamPulse}
              </h2>
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'timers', label: 'Timers' },
                  { id: 'blockers', label: 'Blockers' },
                  { id: 'moves', label: 'Tasks' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFeedFilter(f.id)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                    feedFilter === f.id
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-2xs'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredActivities.map((act) => {
              const isBlocker = act.action === 'blocker_raised';
              const isResolved = act.action === 'blocker_resolved';
              return (
                <div
                  key={act._id}
                  className={`p-3.5 rounded-[16px] border text-[12px] space-y-1 transition-colors ${
                    isBlocker
                      ? 'bg-[#FF3B30]/[0.07] border-[#FF3B30]/25'
                      : isResolved
                      ? 'bg-[#34C759]/[0.08] border-[#34C759]/25'
                      : 'ios-grouped'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {act.actorName}
                    </span>
                    <span className="text-[11px] font-mono text-[#86868B]">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                  <p className="text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
                    {act.summary}
                  </p>
                  {act.issueKey && act.taskId && (
                    <button
                      type="button"
                      onClick={() => onInspectTaskById(act.taskId!)}
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer pt-0.5"
                    >
                      Open {act.issueKey} →
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {totalMemberPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                Showing {(safeMemberPage - 1) * MEMBERS_PER_PAGE + 1}–
                {Math.min(safeMemberPage * MEMBERS_PER_PAGE, filteredMembers.length)} of {filteredMembers.length} engineers
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeMemberPage <= 1}
                  onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-[12px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
                  {safeMemberPage}/{totalMemberPages}
                </span>
                <button
                  type="button"
                  disabled={safeMemberPage >= totalMemberPages}
                  onClick={() => setMemberPage((p) => Math.min(totalMemberPages, p + 1))}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
