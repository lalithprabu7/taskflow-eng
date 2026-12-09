import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BellRing, Send, X } from 'lucide-react';
import { getInitials } from '../lib/format';
import { MonitoredMember } from '../types';

interface NudgeModalProps {
  member: MonitoredMember | null;
  onClose: () => void;
  onSend: (targetUserId: string, message: string, issueKey?: string) => Promise<void>;
}

const PRESET_PINGS = [
  'Quick check-in: need any help or review on your active ticket?',
  'Ready to review your PR — ping me when CI finishes.',
  'Let’s do a quick 2-min sync to unblock this sprint item.',
];

export const NudgeModal: React.FC<NudgeModalProps> = ({ member, onClose, onSend }) => {
  const [message, setMessage] = useState(PRESET_PINGS[0]);
  const [sending, setSending] = useState(false);

  if (!member) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      await onSend(member._id, message.trim(), member.currentTask?.issueKey);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/35 dark:bg-black/65 backdrop-blur-md" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md rounded-[28px] ios-glass p-6 space-y-4 shadow-2xl overflow-hidden"
      >
        <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-xs"
              style={{ backgroundColor: member.avatarColor }}
            >
              {getInitials(member.name)}
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-display text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                <BellRing className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                <span>Ping {member.name}</span>
              </div>
              <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                {member.title}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1-Tap Preset Chips */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_PINGS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setMessage(p)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                message === p
                  ? 'bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/25'
                  : 'ios-grouped text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              Preset {idx + 1}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
            Instant Socket.IO notification
            {member.currentTask ? ` regarding ${member.currentTask.issueKey}` : ''}.
          </div>
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="ios-input w-full px-3.5 py-2.5 rounded-[14px] text-[13px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="ios-btn-primary px-4 py-2 rounded-full text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send Ping'}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
