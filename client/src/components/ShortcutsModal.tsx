import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Command, Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Cmd / Ctrl', 'K'], desc: 'Open Spotlight Command Palette' },
  { keys: ['1'], desc: 'Switch to TL Live Monitor' },
  { keys: ['2'], desc: 'Switch to Sprint Board' },
  { keys: ['3'], desc: 'Switch to My Focus Queue' },
  { keys: ['4'], desc: 'Switch to Daily Standups' },
  { keys: ['5'], desc: 'Switch to Velocity & Load Analytics' },
  { keys: ['6'], desc: 'Switch to Repo Tracker & Git Sync' },
  { keys: ['7'], desc: 'Open AI Copilot & Risk Radar' },
  { keys: ['8'], desc: 'Open Team Directory & Org Settings' },
  { keys: ['Z'], desc: 'Toggle VisionOS Zen Focus Theatre' },
  { keys: ['C'], desc: 'Create New Engineering Ticket' },
  { keys: ['B'], desc: 'Collapse / Expand Floating Sidebar' },
  { keys: ['?'], desc: 'Show / Hide Keyboard Shortcuts' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/35 dark:bg-black/65 backdrop-blur-md"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-md rounded-[28px] ios-glass p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
              <h2 className="font-display text-[17px] font-bold text-gradient-apple">
                Keyboard Shortcuts
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            {SHORTCUTS.map((s) => (
              <div
                key={s.desc}
                className="ios-grouped flex items-center justify-between px-3.5 py-2.5 rounded-[14px] text-[12px]"
              >
                <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">{s.desc}</span>
                <div className="flex items-center gap-1">
                  {s.keys.map((k) => (
                    <kbd
                      key={k}
                      className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] font-mono text-[10px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs"
                    >
                      {k === 'Cmd / Ctrl' && <Command className="w-2.5 h-2.5" />}
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
