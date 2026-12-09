import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, MessageSquarePlus, Sparkles } from 'lucide-react';
import { formatRelativeTime, getInitials } from '../lib/format';
import { StandupUpdate, Task } from '../types';

interface StandupsViewProps {
  standups: StandupUpdate[];
  tasks: Task[];
  onPostStandup: (payload: {
    yesterday: string;
    today: string;
    blockers: string;
    mood: 'energized' | 'steady' | 'stretched' | 'blocked';
    linkedTaskIds: string[];
  }) => Promise<void>;
}

const MOOD_STYLE: Record<StandupUpdate['mood'], { label: string; badge: string }> = {
  energized: {
    label: 'Energized',
    badge: 'bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border-[#34C759]/25',
  },
  steady: {
    label: 'Steady',
    badge: 'bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] border-[#007AFF]/25',
  },
  stretched: {
    label: 'Stretched',
    badge: 'bg-[#FF9500]/12 text-[#B25E00] dark:text-[#FF9F0A] border-[#FF9500]/25',
  },
  blocked: {
    label: 'Blocked',
    badge: 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/25',
  },
};

export const StandupsView: React.FC<StandupsViewProps> = ({ standups, tasks, onPostStandup }) => {
  const [yesterday, setYesterday] = useState('');
  const [today, setToday] = useState('');
  const [blockers, setBlockers] = useState('None');
  const [mood, setMood] = useState<StandupUpdate['mood']>('steady');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yesterday.trim() || !today.trim()) return;
    setSubmitting(true);
    try {
      await onPostStandup({
        yesterday: yesterday.trim(),
        today: today.trim(),
        blockers: blockers.trim() || 'None',
        mood,
        linkedTaskIds: linkedTaskId ? [linkedTaskId] : [],
      });
      setYesterday('');
      setToday('');
      setBlockers('None');
      setLinkedTaskId('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-24 md:pb-8">
      {/* Post Standup Sheet */}
      <div className="lg:col-span-5 ios-card rounded-[26px] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
          <h2 className="font-display text-[17px] font-bold tracking-tight text-gradient-ocean">
            Submit Async Standup
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="standup-yesterday" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Yesterday I shipped
            </label>
            <textarea
              id="standup-yesterday"
              name="yesterday"
              rows={2}
              required
              value={yesterday}
              onChange={(e) => setYesterday(e.target.value)}
              placeholder="Merged PR #241 for OAuth rotation..."
              className="ios-input w-full px-3.5 py-2.5 rounded-[14px] text-[13px] placeholder:text-[#86868B]"
            />
          </div>

          <div>
            <label htmlFor="standup-today" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Today I am focusing on
            </label>
            <textarea
              id="standup-today"
              name="today"
              rows={2}
              required
              value={today}
              onChange={(e) => setToday(e.target.value)}
              placeholder="Completing load tests & reviewing Kabilan's Kanban PR..."
              className="ios-input w-full px-3.5 py-2.5 rounded-[14px] text-[13px] placeholder:text-[#86868B]"
            />
          </div>

          <div>
            <label htmlFor="standup-blockers" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Blockers / Dependencies
            </label>
            <input
              id="standup-blockers"
              name="blockers"
              type="text"
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="None (or mention TL / infra dependency)"
              className="ios-input w-full px-3.5 py-2.5 rounded-[14px] text-[13px]"
            />
          </div>

          {/* Interactive iOS Mood Selector Pills */}
          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Bandwidth / Mood
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(MOOD_STYLE) as Array<StandupUpdate['mood']>).map((m) => {
                const active = mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`px-3 py-2 rounded-[12px] text-[12px] font-semibold border transition-all cursor-pointer ${
                      active
                        ? MOOD_STYLE[m].badge
                        : 'ios-grouped text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    {MOOD_STYLE[m].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="standup-linked-task" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
              Link Ticket
            </label>
            <select
              id="standup-linked-task"
              name="linkedTaskId"
              value={linkedTaskId}
              onChange={(e) => setLinkedTaskId(e.target.value)}
              className="ios-input w-full px-3 py-2.5 rounded-[14px] text-[12px]"
            >
              <option value="">Optional...</option>
              {tasks.slice(0, 12).map((t) => (
                <option key={t._id} value={t._id}>
                  {t.issueKey} · {t.title.slice(0, 28)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ios-btn-primary w-full py-2.5 rounded-full text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Publishing...' : 'Publish Standup Update'}</span>
          </button>
        </form>
      </div>

      {/* Team Standup Feed */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#34C759]" />
            <h2 className="font-display text-[17px] font-bold tracking-tight text-gradient-emerald">
              Team Check-Ins
            </h2>
          </div>
          <span className="text-[12px] font-mono text-[#86868B]">{standups.length} updates</span>
        </div>

        {standups.map((st, idx) => {
          const moodMeta = MOOD_STYLE[st.mood] || MOOD_STYLE.steady;
          const hasBlocker = st.blockers && st.blockers.toLowerCase() !== 'none';
          return (
            <motion.div
              key={st._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="ios-card ios-card-interactive rounded-[24px] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ backgroundColor: st.userId?.avatarColor || '#007AFF' }}
                  >
                    {getInitials(st.userId?.name || 'EN')}
                  </div>
                  <div>
                    <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {st.userId?.name}
                    </div>
                    <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                      {st.userId?.title} · {formatRelativeTime(st.createdAt)}
                    </div>
                  </div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${moodMeta.badge}`}>
                  {moodMeta.label}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                <div className="p-3.5 rounded-[16px] ios-grouped">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gradient-royal mb-1">
                    Yesterday
                  </div>
                  <p className="text-[#1D1D1F] dark:text-[#E5E5EA] leading-relaxed">{st.yesterday}</p>
                </div>
                <div className="p-3.5 rounded-[16px] ios-grouped">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gradient-ocean mb-1">
                    Today
                  </div>
                  <p className="text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed">{st.today}</p>
                </div>
              </div>

              <div
                className={`px-3.5 py-2.5 rounded-[14px] border text-[12px] ${
                  hasBlocker
                    ? 'bg-[#FF3B30]/10 border-[#FF3B30]/25 text-[#D70015] dark:text-[#FF453A]'
                    : 'ios-grouped text-[#6E6E73] dark:text-[#A1A1A6]'
                }`}
              >
                <span className="font-semibold uppercase text-[10px] tracking-wider mr-2">Blockers:</span>
                <span>{st.blockers}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
