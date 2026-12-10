import React from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FolderKanban,
  GitBranch,
  Layers,
  MessageSquareCode,
  PanelLeftClose,
  Radio,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { Project, User, Workspace } from '../types';
import { getInitials, PRESENCE_META } from '../lib/format';
import { AppLang, UI_COPY } from '../lib/i18n';

export type NavTab = 'monitor' | 'board' | 'my_focus' | 'standups' | 'analytics' | 'copilot' | 'repos' | 'team' | 'security';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  projects: Project[];
  selectedProjectId: string;
  onSelectProject: (projectId: string) => void;
  currentUser: User;
  workspace?: Workspace | null;
  onOpenSettings?: () => void;
  openBlockersCount: number;
  workingNowCount: number;
  lang: AppLang;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  activeTab,
  onSelectTab,
  projects,
  selectedProjectId,
  onSelectProject,
  currentUser,
  workspace,
  onOpenSettings,
  openBlockersCount,
  workingNowCount,
  lang,
}) => {
  const t = UI_COPY[lang];

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ElementType;
    badge?: string | number;
    badgeColor?: string;
  }> = [
    {
      id: 'monitor',
      label: t.nav.monitor,
      icon: Radio,
      badge: openBlockersCount > 0 ? `${openBlockersCount} blocked` : `${workingNowCount} live`,
      badgeColor:
        openBlockersCount > 0
          ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/25'
          : 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25',
    },
    { id: 'board', label: t.nav.board, icon: FolderKanban },
    { id: 'my_focus', label: t.nav.my_focus, icon: Timer },
    { id: 'standups', label: t.nav.standups, icon: MessageSquareCode },
    { id: 'analytics', label: t.nav.analytics, icon: BarChart3 },
    {
      id: 'copilot',
      label: t.nav.copilot,
      icon: Sparkles,
      badge: 'AI',
      badgeColor: 'bg-[#5856D6]/12 text-[#5856D6] dark:text-[#8E8DFF] border-[#5856D6]/25',
    },
    {
      id: 'repos',
      label: t.nav.repos,
      icon: GitBranch,
      badge: `${projects.length}`,
      badgeColor: 'bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/20',
    },
    {
      id: 'team',
      label: t.nav.team,
      icon: Users,
      badge: workspace?.memberCount ? `${workspace.memberCount}` : 'ORG',
      badgeColor: 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25',
    },
    {
      id: 'security',
      label: t.nav.security,
      icon: ShieldCheck,
      badge: 'JWT',
      badgeColor: 'bg-[#AF52DE]/12 text-[#8944AB] dark:text-[#BF5AF2] border-[#AF52DE]/25',
    },
  ];

  const presence = PRESENCE_META[currentUser.presenceStatus] || PRESENCE_META.active;

  return (
    <motion.aside
      animate={{ width: collapsed ? 80 : 272 }}
      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
      className="hidden md:flex h-[calc(100vh-1.5rem)] sticky top-3 my-3 ml-3 rounded-[28px] shrink-0 ios-glass flex-col justify-between z-30 select-none overflow-hidden"
    >
      <div className="p-4 space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-1 pt-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[12px] bg-gradient-to-b from-[#1A8DFF] to-[#0071E3] flex items-center justify-center shrink-0 shadow-md shadow-[#0071E3]/25">
              <CheckCircle2 className="w-4 h-4 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display text-[17px] font-extrabold tracking-tight text-gradient-apple truncate">
                  TaskFlow
                </div>
                <div className="text-[11px] font-semibold text-gradient-ocean truncate">
                  {currentUser.role === 'team_lead' ? t.tlHub : t.engHub}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Toggle sidebar (B)"
            className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <PanelLeftClose className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Main Navigation with Apple Spring Sliding Pill */}
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#86868B]">
              {t.operations}
            </div>
          )}
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[14px] text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0071E3] dark:text-[#0A84FF] font-semibold'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="sidebar-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-[14px] bg-white dark:bg-white/[0.12] shadow-xs border border-black/[0.05] dark:border-white/[0.08]"
                  />
                )}
                <item.icon className={`relative z-10 w-4 h-4 shrink-0 ${active ? 'text-[#0071E3] dark:text-[#0A84FF]' : ''}`} />
                {!collapsed && (
                  <>
                    <span className="relative z-10 truncate flex-1 text-left">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`relative z-10 px-2 py-0.5 text-[10px] font-semibold rounded-full border ${item.badgeColor}`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Engineering Streams */}
        <div className="space-y-1 pt-1">
          {!collapsed && (
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#86868B]">
              {t.streams}
            </div>
          )}
          <button
            type="button"
            onClick={() => onSelectProject('all')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[14px] text-[13px] transition-all cursor-pointer ${
              selectedProjectId === 'all'
                ? 'bg-white dark:bg-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold shadow-xs border border-black/[0.05] dark:border-white/[0.08]'
                : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
            {!collapsed && <span className="truncate">{t.allStreams}</span>}
          </button>

          {projects.map((p) => {
            const isSel = selectedProjectId === p._id;
            return (
              <button
                key={p._id}
                type="button"
                onClick={() => {
                  onSelectProject(p._id);
                  if (activeTab === 'monitor') onSelectTab('board');
                }}
                title={collapsed ? `${p.key} · ${p.name}` : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[14px] text-[12px] transition-all cursor-pointer ${
                  isSel
                    ? 'bg-white dark:bg-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold shadow-xs border border-black/[0.05] dark:border-white/[0.08]'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: p.color }}
                />
                {!collapsed && (
                  <>
                    <span className="font-mono text-[11px] font-bold" style={{ color: p.color }}>
                      {p.key}
                    </span>
                    <span className="truncate text-[#6E6E73] dark:text-[#A1A1A6] text-[12px]">
                      {p.name}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Current User Presence Card */}
      <div className="p-3.5 border-t border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={onOpenSettings}
          title="Open profile & workspace settings"
          className="ios-card w-full flex items-center gap-2.5 p-2.5 rounded-[18px] text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <div className="relative shrink-0">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold text-white shadow-xs"
              style={{ backgroundColor: currentUser.avatarColor }}
            >
              {getInitials(currentUser.name)}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#1C1C1E] ${presence.dotClass}`}
            />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {currentUser.name}
                </span>
                {currentUser.role === 'team_lead' && (
                  <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]">
                    TL
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                <Activity className="w-3 h-3 text-[#34C759] shrink-0" />
                <span>{presence.label}</span>
              </div>
            </div>
          )}
        </button>
      </div>
    </motion.aside>
  );
};
