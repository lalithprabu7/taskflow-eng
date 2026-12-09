import { PresenceStatus, PrStatus, TaskPriority, TaskStatus } from '../types';

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatMinutesHuman(minutes: number): string {
  if (!minutes || minutes <= 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export const PRESENCE_META: Record<
  PresenceStatus,
  { label: string; dotClass: string; badgeClass: string; ringClass: string }
> = {
  deep_focus: {
    label: 'Deep Focus',
    dotClass: 'bg-[#34C759] shadow-[0_0_8px_rgba(52,199,89,0.75)]',
    badgeClass:
      'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25',
    ringClass: 'ring-2 ring-[#34C759]/45',
  },
  active: {
    label: 'Active',
    dotClass: 'bg-[#007AFF] shadow-[0_0_8px_rgba(0,122,255,0.65)]',
    badgeClass:
      'bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/25',
    ringClass: 'ring-2 ring-[#007AFF]/40',
  },
  in_review: {
    label: 'In Review',
    dotClass: 'bg-[#5856D6] shadow-[0_0_8px_rgba(88,86,214,0.65)]',
    badgeClass:
      'bg-[#5856D6]/10 text-[#4946C4] dark:text-[#7D7AFF] border-[#5856D6]/25',
    ringClass: 'ring-2 ring-[#5856D6]/40',
  },
  blocked: {
    label: 'Blocked',
    dotClass: 'bg-[#FF3B30] shadow-[0_0_10px_rgba(255,59,48,0.8)] animate-pulse',
    badgeClass:
      'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/25',
    ringClass: 'ring-2 ring-[#FF3B30]/55',
  },
  idle: {
    label: 'Available',
    dotClass: 'bg-[#FF9500]',
    badgeClass:
      'bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A] border-[#FF9500]/25',
    ringClass: 'ring-2 ring-[#FF9500]/30',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-[#8E8E93]',
    badgeClass:
      'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#A1A1A6] border-black/[0.08] dark:border-white/[0.1]',
    ringClass: 'ring-1 ring-black/10 dark:ring-white/15',
  },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; color: string; pillClass: string }
> = {
  backlog: {
    label: 'Backlog',
    color: '#8E8E93',
    pillClass:
      'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#A1A1A6] border-black/[0.08] dark:border-white/[0.1]',
  },
  todo: {
    label: 'To Do',
    color: '#636366',
    pillClass:
      'bg-black/[0.06] dark:bg-white/[0.1] text-[#3A3A3C] dark:text-[#E5E5EA] border-black/[0.09] dark:border-white/[0.12]',
  },
  in_progress: {
    label: 'In Progress',
    color: '#007AFF',
    pillClass:
      'bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/25',
  },
  in_review: {
    label: 'In Review',
    color: '#5856D6',
    pillClass:
      'bg-[#5856D6]/10 text-[#4946C4] dark:text-[#7D7AFF] border-[#5856D6]/25',
  },
  blocked: {
    label: 'Blocked',
    color: '#FF3B30',
    pillClass:
      'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/25',
  },
  done: {
    label: 'Done',
    color: '#34C759',
    pillClass:
      'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25',
  },
};

export const PRIORITY_META: Record<TaskPriority, { label: string; badgeClass: string }> = {
  urgent: {
    label: 'Urgent',
    badgeClass: 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/25',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A] border-[#FF9500]/25',
  },
  medium: {
    label: 'Medium',
    badgeClass: 'bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/25',
  },
  low: {
    label: 'Low',
    badgeClass:
      'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#A1A1A6] border-black/[0.08] dark:border-white/[0.1]',
  },
};

export const PR_STATUS_META: Record<PrStatus, { label: string; className: string }> = {
  none: {
    label: 'No PR',
    className:
      'text-[#86868B] border-black/[0.07] dark:border-white/[0.08] bg-black/[0.03] dark:bg-white/[0.04]',
  },
  draft: {
    label: 'Draft PR',
    className:
      'text-[#6E6E73] dark:text-[#AEAEB2] border-black/[0.09] dark:border-white/[0.12] bg-black/[0.05] dark:bg-white/[0.07]',
  },
  open: {
    label: 'PR Open',
    className: 'text-[#0071E3] dark:text-[#64D2FF] border-[#007AFF]/25 bg-[#007AFF]/10',
  },
  ci_failing: {
    label: 'CI Failing',
    className: 'text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/25 bg-[#FF3B30]/10',
  },
  ci_passing: {
    label: 'CI Passing',
    className: 'text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25 bg-[#34C759]/12',
  },
  merged: {
    label: 'Merged',
    className: 'text-[#8944AB] dark:text-[#BF5AF2] border-[#AF52DE]/25 bg-[#AF52DE]/12',
  },
};
