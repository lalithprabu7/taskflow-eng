import React, { useEffect, useState } from 'react';
import {
  Command,
  Keyboard,
  LogOut,
  Maximize2,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Square,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { formatDurationHMS, PRESENCE_META } from '../lib/format';
import { AppLang, UI_COPY } from '../lib/i18n';
import { PresenceStatus, User } from '../types';
import { NavTab } from './Sidebar';

interface TopBarProps {
  activeTab: NavTab;
  currentUser: User;
  socketConnected: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  lang: AppLang;
  onToggleLang: () => void;
  onOpenCommandPalette: () => void;
  onOpenCreateTask: () => void;
  onInspectActiveTask?: () => void;
  onOpenZenFocus?: () => void;
  onOpenShortcuts?: () => void;
  onOpenSettings?: () => void;
  onChangePresence: (status: PresenceStatus) => void;
  onStopFocusTimer: () => void;
  onQuickSwitchRole: (email: string) => void;
  demoUsers: User[];
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  currentUser,
  socketConnected,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  onOpenCommandPalette,
  onOpenCreateTask,
  onInspectActiveTask,
  onOpenZenFocus,
  onOpenShortcuts,
  onOpenSettings,
  onChangePresence,
  onStopFocusTimer,
  onQuickSwitchRole,
  demoUsers,
  onLogout,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const t = UI_COPY[lang];
  const firstName = currentUser.name.split(' ')[0];

  useEffect(() => {
    if (!currentUser.activeSessionStartedAt) {
      setElapsedSec(0);
      return;
    }
    const update = () => {
      const diff = Math.floor(
        (Date.now() - new Date(currentUser.activeSessionStartedAt!).getTime()) / 1000
      );
      setElapsedSec(Math.max(0, diff));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [currentUser.activeSessionStartedAt]);

  return (
    <div className="sticky top-3 z-20 px-4 md:px-6 pt-3">
      <header className="ios-glass rounded-[24px] px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Title, Personalized Greeting & Live Sync */}
          <div className="flex items-center gap-4 min-w-0">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-[19px] md:text-[22px] font-extrabold tracking-[-0.03em] text-gradient-apple">
                  {t.nav[activeTab]}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    socketConnected
                      ? 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25'
                      : 'bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A] border-[#FF9500]/25'
                  }`}
                >
                  {socketConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  <span>{socketConnected ? t.liveSync : t.reconnecting}</span>
                </span>
                <span className="hidden lg:inline-flex items-center gap-1 text-[12px] font-semibold">
                  <span className="text-gradient-royal">
                    {lang === 'ta' ? `வணக்கம், ${firstName}` : `Vanakkam, ${firstName}`}
                  </span>
                </span>
              </div>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] hidden sm:block mt-0.5">
                {t.navSub[activeTab]}
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 md:gap-2.5 flex-wrap">
            {/* iOS Dynamic Island Active Focus Capsule */}
            {currentUser.activeSessionId && currentUser.currentTask && (
              <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#1D1D1F] dark:bg-[#2C2C2E] text-white shadow-md border border-black/15 dark:border-white/15">
                <button
                  type="button"
                  onClick={onInspectActiveTask}
                  title="Open active focus ticket"
                  className="flex items-center gap-2.5 cursor-pointer hover:opacity-90"
                >
                  <span className="flex items-end gap-0.5 h-3">
                    <span className="w-0.5 h-2 bg-[#30D158] rounded-full ios-wave-bar" />
                    <span className="w-0.5 h-3 bg-[#30D158] rounded-full ios-wave-bar [animation-delay:0.2s]" />
                    <span className="w-0.5 h-1.5 bg-[#30D158] rounded-full ios-wave-bar [animation-delay:0.4s]" />
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#64D2FF]">
                    {currentUser.currentTask.issueKey}
                  </span>
                  <span className="font-mono text-[12px] font-medium text-white tabular-nums">
                    {formatDurationHMS(elapsedSec)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenZenFocus}
                  title="Enter Zen Focus Theatre (Z)"
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-[#64D2FF] transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={onStopFocusTimer}
                  title="Stop focus timer & log time"
                  className="p-1 rounded-full bg-[#FF453A]/20 hover:bg-[#FF453A]/35 text-[#FF453A] transition-colors cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                </button>
              </div>
            )}

            {/* Presence Selector */}
            <select
              id="topbar-presence-select"
              name="presenceStatus"
              aria-label="Update your live team status"
              value={currentUser.presenceStatus}
              onChange={(e) => onChangePresence(e.target.value as PresenceStatus)}
              title="Update your live team status"
              className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs focus:outline-none focus:border-[#007AFF] cursor-pointer"
            >
              {Object.entries(PRESENCE_META).map(([key, meta]) => (
                <option key={key} value={key} className="bg-white dark:bg-[#1C1C1E]">
                  {meta.label}
                </option>
              ))}
            </select>

            {/* Demo Persona Switcher */}
            {demoUsers.length > 0 && (
              <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] shadow-2xs">
                <RefreshCw className="w-3 h-3 text-[#007AFF] dark:text-[#0A84FF]" />
                <select
                  id="topbar-demo-user-select"
                  name="demoUser"
                  aria-label="Switch active Tamil engineer"
                  value={currentUser.email}
                  onChange={(e) => onQuickSwitchRole(e.target.value)}
                  title="Switch active Tamil engineer (Demo)"
                  className="bg-transparent text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none cursor-pointer"
                >
                  {demoUsers.map((u) => (
                    <option
                      key={u._id}
                      value={u.email}
                      className="bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      {u.name} ({u.role === 'team_lead' ? 'TL' : u.department})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Spotlight Cmd+K */}
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.03] dark:hover:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white shadow-2xs transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.spotlight}</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] text-[10px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            {/* Language Switcher (EN / தமிழ்) */}
            <button
              type="button"
              onClick={onToggleLang}
              title="Switch between English and தமிழ்"
              className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.04] dark:hover:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-semibold text-[#0071E3] dark:text-[#0A84FF] shadow-2xs transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'தமிழ்' : 'EN'}
            </button>

            {/* Shortcuts HUD Button */}
            <button
              type="button"
              onClick={onOpenShortcuts}
              title="Keyboard shortcuts (?)"
              className="hidden sm:flex p-2 rounded-full bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.04] dark:hover:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] text-[#6E6E73] dark:text-[#A1A1A6] shadow-2xs transition-colors cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </button>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Switch to iOS Dark' : 'Switch to iOS Light'}
              className="p-2 rounded-full bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.04] dark:hover:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] text-[#6E6E73] dark:text-[#A1A1A6] shadow-2xs transition-colors cursor-pointer"
            >
              {theme === 'light' ? (
                <Moon className="w-3.5 h-3.5 text-[#5856D6]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#FF9F0A]" />
              )}
            </button>

            {/* New Task CTA */}
            <button
              type="button"
              onClick={onOpenCreateTask}
              className="ios-btn-primary flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.newTask}</span>
            </button>

            {/* Settings */}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title="Profile & workspace settings"
                className="p-2 rounded-full bg-white dark:bg-[#1C1C1E] hover:bg-black/[0.04] dark:hover:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] text-[#6E6E73] dark:text-[#A1A1A6] shadow-2xs transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Logout */}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="p-2 rounded-full bg-white dark:bg-[#1C1C1E] hover:bg-[#FF3B30]/10 border border-black/[0.08] dark:border-white/[0.12] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#D70015] dark:hover:text-[#FF453A] shadow-2xs transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>
    </div>
  );
};
