import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Maximize2,
  Minimize2,
  Square,
  X,
} from 'lucide-react';
import { formatDurationHMS, formatMinutesHuman } from '../lib/format';
import { Task, User } from '../types';

interface FocusTheatreModalProps {
  open: boolean;
  currentUser: User;
  task: Task | null;
  onClose: () => void;
  onStopFocus: () => void;
  onToggleSubtask: (taskId: string, subtasks: Task['subtasks']) => Promise<void>;
  onOpenTaskDrawer: (task: Task) => void;
}

export const FocusTheatreModal: React.FC<FocusTheatreModalProps> = ({
  open,
  currentUser,
  task,
  onClose,
  onStopFocus,
  onToggleSubtask,
  onOpenTaskDrawer,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [ambientPulse, setAmbientPulse] = useState(true);

  useEffect(() => {
    if (!open || !currentUser.activeSessionStartedAt) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.floor(
        (Date.now() - new Date(currentUser.activeSessionStartedAt!).getTime()) / 1000
      );
      setElapsedSec(Math.max(0, diff));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [open, currentUser.activeSessionStartedAt]);

  if (!open) return null;

  const activeTask = task || (currentUser.currentTask as unknown as Task | null);
  const subtasks = activeTask?.subtasks || [];
  const completedCount = subtasks.filter((s) => s.completed).length;

  // 50-minute deep work cycle progress ring
  const cycleTargetSec = 50 * 60;
  const ringPct = Math.min(100, Math.max(4, Math.round((elapsedSec / cycleTargetSec) * 100)));
  const r = 104;
  const circ = 2 * Math.PI * r;
  const offset = circ - (ringPct / 100) * circ;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 md:p-8">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#050508]/85 backdrop-blur-2xl"
        />

        {/* Breathing Spatial Aura */}
        {ambientPulse && (
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
            <div className="ios-aura-orb w-[540px] h-[540px] rounded-full bg-[#007AFF]/20 blur-[140px]" />
            <div className="ios-aura-orb [animation-delay:5s] w-[420px] h-[420px] rounded-full bg-[#AF52DE]/18 blur-[130px] -ml-40" />
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="relative z-10 w-full max-w-3xl rounded-[36px] bg-[#141417]/90 border border-white/[0.14] shadow-[0_32px_96px_rgba(0,0,0,0.75)] p-7 md:p-10 text-white overflow-hidden"
        >
          <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

          {/* Header Bar */}
          <div className="flex items-center justify-between gap-3 mb-8">
            <div className="flex items-center gap-2.5">
              <span className="flex items-end gap-0.5 h-3">
                <span className="w-0.5 h-2 bg-[#30D158] rounded-full ios-wave-bar" />
                <span className="w-0.5 h-3 bg-[#30D158] rounded-full ios-wave-bar [animation-delay:0.2s]" />
                <span className="w-0.5 h-1.5 bg-[#30D158] rounded-full ios-wave-bar [animation-delay:0.4s]" />
              </span>
              <span className="text-[12px] font-semibold uppercase tracking-widest text-[#30D158]">
                Zen Focus Theatre
              </span>
              {activeTask && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/[0.1] font-mono text-[11px] font-bold text-[#64D2FF]">
                  {activeTask.issueKey}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAmbientPulse((v) => !v)}
                className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-medium text-white/80 cursor-pointer flex items-center gap-1.5"
              >
                {ambientPulse ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                <span>{ambientPulse ? 'Calm Aura On' : 'Calm Aura Off'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Halo Clock & Ticket Details */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Concentric Focus Halo Ring */}
            <div className="md:col-span-5 flex flex-col items-center justify-center">
              <div className="relative flex items-center justify-center">
                <svg width="236" height="236" className="-rotate-90">
                  <defs>
                    <linearGradient id="zenRingGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#30D158" />
                      <stop offset="50%" stopColor="#0A84FF" />
                      <stop offset="100%" stopColor="#BF5AF2" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="118"
                    cy="118"
                    r={r}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="118"
                    cy="118"
                    r={r}
                    fill="none"
                    stroke="url(#zenRingGrad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-white/50">
                    Deep Work
                  </div>
                  <div className="font-mono text-[38px] font-bold tracking-tight tabular-nums text-white mt-1">
                    {formatDurationHMS(elapsedSec)}
                  </div>
                  <div className="text-[11px] text-[#64D2FF] font-mono mt-1">
                    {currentUser.name}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Ticket & Subtask Panel */}
            <div className="md:col-span-7 space-y-5">
              {activeTask ? (
                <>
                  <div className="space-y-2">
                    <h2 className="font-display text-[22px] md:text-[25px] font-extrabold tracking-tight text-white leading-snug">
                      {activeTask.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 text-[12px] text-white/60 font-mono">
                      {activeTask.gitBranch && (
                        <span className="inline-flex items-center gap-1.5 text-[#64D2FF]">
                          <GitBranch className="w-3.5 h-3.5" />
                          {activeTask.gitBranch}
                        </span>
                      )}
                      {typeof activeTask.loggedMinutes === 'number' && (
                        <span>
                          Logged: {formatMinutesHuman(activeTask.loggedMinutes)} /{' '}
                          {formatMinutesHuman(activeTask.estimatedMinutes || 0)}
                        </span>
                      )}
                    </div>
                  </div>

                  {subtasks.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                        Live Checklist ({completedCount}/{subtasks.length})
                      </div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {subtasks.map((sub, idx) => (
                          <label
                            key={sub._id || idx}
                            className="flex items-center gap-2.5 p-2.5 rounded-[14px] bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] cursor-pointer text-[13px] transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={sub.completed}
                              onChange={() => {
                                const updated = subtasks.map((s, i) =>
                                  i === idx ? { ...s, completed: !s.completed } : s
                                );
                                onToggleSubtask(activeTask._id, updated);
                              }}
                              className="rounded accent-[#30D158] w-4 h-4"
                            />
                            <span className={sub.completed ? 'line-through text-white/40' : 'text-white/90'}>
                              {sub.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onStopFocus();
                        onClose();
                      }}
                      className="px-5 py-2.5 rounded-full bg-[#FF453A] hover:bg-[#FF3B30] text-[13px] font-semibold text-white flex items-center gap-2 shadow-lg shadow-[#FF453A]/25 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Complete &amp; Log Time</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTaskDrawer(activeTask);
                      }}
                      className="px-4 py-2.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-[13px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-[#FF9F0A]" />
                      <span>Open Full Inspector</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-6 rounded-[20px] bg-white/[0.06] border border-white/[0.1] space-y-3">
                  <div className="flex items-center gap-2 text-[#30D158] font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>No active focus timer running</span>
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">
                    Start a focus timer on any ticket from the Sprint Board or TL Live Monitor to activate the live Zen Focus Theatre.
                  </p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
