import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Plus, Radio, Search, Sparkles, Timer } from 'lucide-react';
import { Task } from '../types';
import { NavTab } from './Sidebar';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  onNavigate: (tab: NavTab) => void;
  onSelectTask: (task: Task) => void;
  onOpenCreateTask: () => void;
  onStartFocus: (taskId: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  tasks,
  onNavigate,
  onSelectTask,
  onOpenCreateTask,
  onStartFocus,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const actions = useMemo(
    () => [
      { id: 'new-task', label: 'Create New Engineering Ticket', shortcut: 'C', run: onOpenCreateTask },
      { id: 'nav-monitor', label: 'Go to TL Live Monitor', shortcut: '1', run: () => onNavigate('monitor') },
      { id: 'nav-board', label: 'Go to Sprint Kanban Board', shortcut: '2', run: () => onNavigate('board') },
      { id: 'nav-focus', label: 'Go to My Focus Queue', shortcut: '3', run: () => onNavigate('my_focus') },
      { id: 'nav-standups', label: 'Go to Daily Standups', shortcut: '4', run: () => onNavigate('standups') },
      { id: 'nav-analytics', label: 'Go to Velocity & Load Analytics', shortcut: '5', run: () => onNavigate('analytics') },
      { id: 'nav-repos', label: 'Go to Repo Tracker & Git Sync', shortcut: '6', run: () => onNavigate('repos') },
      { id: 'nav-copilot', label: 'Open AI Copilot & Delivery Risk Radar', shortcut: '7', run: () => onNavigate('copilot') },
    { id: 'nav-team', label: 'Go to Team Directory & 100-User Org', shortcut: '8', run: () => onNavigate('team') },
    ],
    [onNavigate, onOpenCreateTask]
  );

  const filteredActions = actions.filter((a) =>
    a.label.toLowerCase().includes(query.toLowerCase())
  );

  const filteredTasks = tasks
    .filter(
      (t) =>
        t.title.toLowerCase().includes(query.toLowerCase()) ||
        t.issueKey.toLowerCase().includes(query.toLowerCase())
    )
    .slice(0, 6);

  const totalItems = filteredActions.length + filteredTasks.length;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (totalItems === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < filteredActions.length) {
        filteredActions[activeIndex]?.run();
        onClose();
      } else {
        const task = filteredTasks[activeIndex - filteredActions.length];
        if (task) {
          onSelectTask(task);
          onClose();
        }
      }
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/30 dark:bg-black/65 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -10 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-xl rounded-[26px] ios-glass overflow-hidden shadow-2xl"
        >
          <div className="ios-iridescent-line h-[2.5px] w-full" />
          <div className="flex items-center gap-3 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
            <Search className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
            <input
              id="command-palette-search"
              name="commandQuery"
              aria-label="Spotlight Search: tickets, views, or commands"
              autoFocus
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Spotlight Search: tickets, views, or commands..."
              className="w-full bg-transparent text-[15px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none"
            />
            <kbd className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] text-[10px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
              ↑↓ ↵
            </kbd>
          </div>

          <div className="max-h-[380px] overflow-y-auto p-2.5 space-y-3">
            {filteredActions.length > 0 && (
              <div>
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Quick Commands
                </div>
                {filteredActions.map((act, idx) => {
                  const isSel = activeIndex === idx;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        act.run();
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[14px] text-[13px] font-medium transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]'
                          : 'text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#007AFF]/10'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {act.id === 'new-task' ? (
                          <Plus className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
                        ) : (
                          <Radio className="w-4 h-4 text-[#86868B]" />
                        )}
                        {act.label}
                      </span>
                      <kbd className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] font-mono text-[10px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        {act.shortcut}
                      </kbd>
                    </button>
                  );
                })}
              </div>
            )}

            {filteredTasks.length > 0 && (
              <div>
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Engineering Tickets
                </div>
                {filteredTasks.map((t, tIdx) => {
                  const globalIdx = filteredActions.length + tIdx;
                  const isSel = activeIndex === globalIdx;
                  return (
                    <div
                      key={t._id}
                      onMouseEnter={() => setActiveIndex(globalIdx)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] transition-colors ${
                        isSel
                          ? 'bg-[#007AFF]/12'
                          : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTask(t);
                          onClose();
                        }}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
                        <span className="font-mono text-[12px] font-semibold text-[#0071E3] dark:text-[#0A84FF] shrink-0">
                          {t.issueKey}
                        </span>
                        <span className="text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                          {t.title}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onStartFocus(t._id);
                            onClose();
                          }}
                          title="Start focus timer"
                          className="p-1.5 rounded-full bg-[#34C759]/14 hover:bg-[#34C759]/25 text-[#1B8A3A] dark:text-[#30D158] cursor-pointer"
                        >
                          <Timer className="w-3.5 h-3.5" />
                        </button>
                        <ArrowRight className="w-3.5 h-3.5 text-[#86868B]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
