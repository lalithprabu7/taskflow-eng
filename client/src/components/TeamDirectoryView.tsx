import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { api } from '../lib/api';
import { getInitials, PRESENCE_META } from '../lib/format';
import { DirectoryResponse, User, Workspace } from '../types';
import { SpotlightCard } from './SpotlightCard';

interface TeamDirectoryViewProps {
  currentUser: User;
  workspace: Workspace | null;
  onWorkspaceUpdated: () => Promise<void>;
  onNotify: (toast: { title: string; body?: string; tone: 'info' | 'success' | 'alert' }) => void;
}

export const TeamDirectoryView: React.FC<TeamDirectoryViewProps> = ({
  currentUser,
  workspace: initialWorkspace,
  onWorkspaceUpdated,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [role, setRole] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [dirData, setDirData] = useState<DirectoryResponse | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [rotatingInvite, setRotatingInvite] = useState(false);
  const [scaleBusy, setScaleBusy] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const isLead = currentUser.role === 'team_lead';

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDirectory({
        search: search.trim() || undefined,
        department,
        role,
        page,
        limit: 12,
      });
      setDirData(res);
    } catch (err) {
      onNotify({
        tone: 'alert',
        title: 'Directory sync failed',
        body: err instanceof Error ? err.message : 'Unable to load members',
      });
    } finally {
      setLoading(false);
    }
  }, [search, department, role, page, onNotify]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchDirectory();
    }, 120);
    return () => clearTimeout(id);
  }, [fetchDirectory]);

  const ws = dirData?.workspace || initialWorkspace;
  const members = dirData?.members || [];
  const pagination = dirData?.pagination || { total: 0, page: 1, limit: 12, pages: 1 };
  const seatCount = ws?.memberCount ?? pagination.total;
  const maxSeats = ws?.maxSeats || 250;
  const seatPct = Math.min(100, Math.round((seatCount / maxSeats) * 100));

  const handleCopyCode = async () => {
    if (!ws?.inviteCode) return;
    await navigator.clipboard.writeText(ws.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = async () => {
    if (!ws?.inviteCode) return;
    const url = `${window.location.origin}/?invite=${encodeURIComponent(ws.inviteCode)}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleRotateInvite = async () => {
    setRotatingInvite(true);
    try {
      await api.regenerateInvite();
      await Promise.all([fetchDirectory(), onWorkspaceUpdated()]);
      onNotify({ tone: 'success', title: 'Invite code rotated' });
    } catch (err) {
      onNotify({ tone: 'alert', title: 'Rotation failed', body: String(err) });
    } finally {
      setRotatingInvite(false);
    }
  };

  const handleSimulate100 = async () => {
    setScaleBusy(true);
    try {
      const res = await api.simulateScale(100);
      await Promise.all([fetchDirectory(), onWorkspaceUpdated()]);
      onNotify({
        tone: 'success',
        title: `Scaled to ${res.totalUsers} Active Engineers`,
        body: res.createdUsers > 0 ? `Seeded ${res.createdUsers} members & ${res.createdTasks} sprint tickets.` : res.message,
      });
    } catch (err) {
      onNotify({ tone: 'alert', title: 'Scale simulation failed', body: String(err) });
    } finally {
      setScaleBusy(false);
    }
  };

  const handleResetScale = async () => {
    setScaleBusy(true);
    try {
      const res = await api.resetScale();
      setPage(1);
      await Promise.all([fetchDirectory(), onWorkspaceUpdated()]);
      onNotify({
        tone: 'info',
        title: 'Simulated Scale Data Cleared',
        body: `Removed ${res.removedUsers} benchmark seats · ${res.totalUsers} core members remain.`,
      });
    } catch (err) {
      onNotify({ tone: 'alert', title: 'Reset failed', body: String(err) });
    } finally {
      setScaleBusy(false);
    }
  };

  const handleRoleChange = async (memberId: string, nextRole: User['role']) => {
    setUpdatingId(memberId);
    try {
      await api.updateMemberRole(memberId, { role: nextRole });
      await Promise.all([fetchDirectory(), onWorkspaceUpdated()]);
      onNotify({ tone: 'success', title: 'Role updated', body: `Member role set to ${nextRole.replace('_', ' ')}` });
    } catch (err) {
      onNotify({ tone: 'alert', title: 'Update failed', body: String(err) });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-[1480px] mx-auto space-y-6 pb-24 md:pb-10">
      {/* Top Organization & Invite Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SpotlightCard className="lg:col-span-7 ios-glass rounded-[28px] p-5 md:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] flex items-center justify-center text-white shadow-md shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-[19px] font-extrabold text-gradient-apple truncate">
                    {ws?.name || 'TaskFlow Workspace'}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] border border-[#34C759]/25">
                    {ws?.plan || 'startup'} · {maxSeats} seats
                  </span>
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  Multi-tenant isolation, RBAC access control &amp; instant invite onboarding
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="font-display text-[22px] font-extrabold text-gradient-ocean tabular-nums leading-none">
                {seatCount} / {maxSeats}
              </div>
              <div className="text-[11px] text-[#86868B] mt-1">Active workspace seats</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(3, seatPct)}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#007AFF] via-[#5856D6] to-[#34C759]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                Invite Code:
              </span>
              <code className="px-3 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.1] font-mono text-[12px] font-bold text-[#0071E3] dark:text-[#64D2FF]">
                {ws?.inviteCode || 'SANGAM-HQ'}
              </code>
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3 py-1 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3 h-3 text-[#34C759]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3 h-3 text-[#34C759]" /> : <Link2 className="w-3 h-3 text-[#0071E3]" />}
                <span>{copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}</span>
              </button>
            </div>

            {isLead && (
              <button
                type="button"
                disabled={rotatingInvite}
                onClick={handleRotateInvite}
                className="px-3 py-1 rounded-full bg-[#AF52DE]/12 hover:bg-[#AF52DE]/20 text-[#8944AB] dark:text-[#BF5AF2] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${rotatingInvite ? 'animate-spin' : ''}`} />
                <span>Rotate Code</span>
              </button>
            )}
          </div>
        </SpotlightCard>

        {/* 100-User Scale Benchmark Panel */}
        <div className="lg:col-span-5 ios-card rounded-[28px] p-5 md:p-6 flex flex-col justify-between gap-4 border border-[#5856D6]/20">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-gradient-royal">
                <Sparkles className="w-4 h-4 text-[#AF52DE]" />
                100-User Concurrency Benchmark
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF] font-mono text-[10px] font-bold">
                GZIP + TTL CACHE
              </span>
            </div>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
              Test TaskFlow under real 100-engineer scale with server-side pagination, workspace-scoped caching, and Socket.IO room isolation.
            </p>
          </div>

          {isLead ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={scaleBusy}
                onClick={handleSimulate100}
                className="ios-btn-primary px-4 py-2 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {scaleBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                <span>{seatCount >= 100 ? '100+ Seats Active' : 'Seed 100 Engineers'}</span>
              </button>
              <button
                type="button"
                disabled={scaleBusy}
                onClick={handleResetScale}
                className="px-3.5 py-2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-[#FF3B30]/12 hover:text-[#D70015] dark:hover:text-[#FF453A] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset to Core Squad</span>
              </button>
            </div>
          ) : (
            <div className="text-[11px] font-mono text-[#86868B]">
              Team Lead role required to run 100-user scale seeding.
            </div>
          )}
        </div>
      </div>

      {/* Directory Search & Filter Bar */}
      <div className="ios-card rounded-[24px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="directory-search"
              name="directorySearch"
              aria-label="Search workspace members by name, email, or skill"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or skill..."
              className="ios-input w-full pl-9 pr-3.5 py-2 rounded-full text-[12px]"
            />
          </div>

          <select
            id="directory-dept-filter"
            name="directoryDept"
            aria-label="Filter directory by squad"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            className="ios-input px-3 py-2 rounded-full text-[12px] font-medium cursor-pointer"
          >
            <option value="all">All Squads</option>
            <option value="Backend">Backend</option>
            <option value="Frontend">Frontend</option>
            <option value="Platform">Platform</option>
            <option value="DevOps">DevOps</option>
            <option value="QA">QA</option>
            <option value="Security">Security</option>
          </select>

          <select
            id="directory-role-filter"
            name="directoryRole"
            aria-label="Filter directory by role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="ios-input px-3 py-2 rounded-full text-[12px] font-medium cursor-pointer"
          >
            <option value="all">All Roles</option>
            <option value="team_lead">Team Lead</option>
            <option value="engineer">Engineer</option>
            <option value="devops">DevOps / SRE</option>
            <option value="qa">QA</option>
          </select>
        </div>

        <div className="flex items-center gap-2 text-[12px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
          <Users className="w-3.5 h-3.5 text-[#0071E3]" />
          <span>{pagination.total} matched</span>
        </div>
      </div>

      {/* Paginated Directory Cards */}
      {loading && members.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((k) => (
            <div key={k} className="h-36 rounded-[22px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => {
            const pMeta = PRESENCE_META[m.presenceStatus] || PRESENCE_META.active;
            return (
              <div
                key={m._id}
                className="ios-card ios-card-interactive rounded-[22px] p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white"
                        style={{ backgroundColor: m.avatarColor }}
                      >
                        {getInitials(m.name)}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#1C1C1E] ${pMeta.dotClass}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {m.name}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                        {m.title}
                      </div>
                      <div className="text-[10px] font-mono text-[#86868B] truncate">{m.email}</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-[10px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6] shrink-0">
                    {m.department}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1">
                  {(m.skills || []).slice(0, 4).map((sk) => (
                    <span
                      key={sk}
                      className="px-2 py-0.5 rounded-full bg-[#007AFF]/10 text-[#0071E3] dark:text-[#64D2FF] text-[10px] font-medium"
                    >
                      {sk}
                    </span>
                  ))}
                </div>

                <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#86868B]">
                    Cap: {m.capacityHoursPerWeek || 40}h/wk
                  </span>

                  {isLead && m._id !== currentUser._id ? (
                    <select
                      aria-label={`Change role for ${m.name}`}
                      disabled={updatingId === m._id}
                      value={m.role}
                      onChange={(e) => handleRoleChange(m._id, e.target.value as User['role'])}
                      className="ios-input px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                    >
                      <option value="engineer">Engineer</option>
                      <option value="team_lead">Team Lead</option>
                      <option value="devops">DevOps</option>
                      <option value="qa">QA</option>
                    </select>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5856D6] dark:text-[#8E8DFF]">
                      <Shield className="w-3 h-3" />
                      {m.role.replace('_', ' ').toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-1.5 rounded-full ios-card text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="text-[12px] font-mono text-[#6E6E73] dark:text-[#A1A1A6]">
            Page {pagination.page} / {pagination.pages} ({pagination.total} users)
          </span>
          <button
            type="button"
            disabled={page >= pagination.pages}
            onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
            className="px-3.5 py-1.5 rounded-full ios-card text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
