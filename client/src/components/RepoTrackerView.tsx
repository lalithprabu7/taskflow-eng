import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GitCommit,
  GitFork,
  GitPullRequest,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatRelativeTime, TASK_STATUS_META } from '../lib/format';
import { Project, RepoPulse, Task } from '../types';
import { SpotlightCard } from './SpotlightCard';

interface RepoTrackerViewProps {
  projects: Project[];
  tasks: Task[];
  onTrackRepo: (payload: { repoUrl: string; key?: string; name?: string }) => Promise<Project>;
  onUpdateProjectRepo: (projectId: string, repoUrl: string) => Promise<void>;
  onImportToTask: (payload: {
    title: string;
    description: string;
    projectId: string;
    gitBranch?: string;
    prUrl?: string;
    prStatus?: 'open' | 'draft' | 'none';
  }) => Promise<void>;
  onInspectTask: (task: Task) => void;
}

const SAMPLE_REPOS = [
  { label: 'vitejs/vite', url: 'https://github.com/vitejs/vite' },
  { label: 'expressjs/express', url: 'https://github.com/expressjs/express' },
  { label: 'facebook/react', url: 'https://github.com/facebook/react' },
];

export const RepoTrackerView: React.FC<RepoTrackerViewProps> = ({
  projects,
  tasks,
  onTrackRepo,
  onUpdateProjectRepo,
  onImportToTask,
  onInspectTask,
}) => {
  const [repoInput, setRepoInput] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [connecting, setConnecting] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?._id || '');
  const [pulse, setPulse] = useState<RepoPulse | null>(null);
  const [loadingPulse, setLoadingPulse] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'commits' | 'pulls' | 'issues' | 'tickets'>('commits');

  const [editingRepoId, setEditingRepoId] = useState<string | null>(null);
  const [editRepoUrl, setEditRepoUrl] = useState('');
  const [importingId, setImportingId] = useState<string | null>(null);

  const activeProject = projects.find((p) => p._id === selectedProjectId) || projects[0] || null;

  const loadPulse = async (url?: string) => {
    if (!url) {
      setPulse(null);
      return;
    }
    setLoadingPulse(true);
    try {
      const res = await api.getRepoPulse(url);
      setPulse(res.pulse);
    } catch {
      setPulse(null);
    } finally {
      setLoadingPulse(false);
    }
  };

  useEffect(() => {
    if (activeProject?.repoUrl) {
      loadPulse(activeProject.repoUrl);
    } else {
      setPulse(null);
    }
  }, [activeProject?._id, activeProject?.repoUrl]);

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim()) return;
    setConnecting(true);
    try {
      const created = await onTrackRepo({
        repoUrl: repoInput.trim(),
        key: customKey.trim() || undefined,
      });
      setSelectedProjectId(created._id);
      setRepoInput('');
      setCustomKey('');
    } finally {
      setConnecting(false);
    }
  };

  const handleSaveInlineRepo = async (projectId: string) => {
    await onUpdateProjectRepo(projectId, editRepoUrl.trim());
    setEditingRepoId(null);
    setEditRepoUrl('');
  };

  const projectTasks = tasks.filter((t) => {
    const pId = typeof t.projectId === 'string' ? t.projectId : t.projectId?._id;
    return activeProject && pId === activeProject._id;
  });

  return (
    <div className="p-4 md:p-6 max-w-[1520px] mx-auto space-y-6 pb-24 md:pb-8">
      {/* Hero Connect & Track Repository Bar */}
      <SpotlightCard className="relative overflow-hidden ios-glass rounded-[28px] p-6 md:p-7 space-y-5">
        <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Live GitHub &amp; Repository Telemetry</span>
            </div>
            <h2 className="font-display text-[22px] md:text-[26px] font-extrabold tracking-tight text-gradient-apple">
              Track Any Repository Link in Real Time
            </h2>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6] max-w-2xl">
              Paste a GitHub repository URL (`https://github.com/owner/repo` or `owner/repo`) to connect it as a live Engineering Stream—inspect commits, branches, open PRs, and import issues straight into your Sprint Board.
            </p>
          </div>
        </div>

        <form onSubmit={handleConnectSubmit} className="relative z-10 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-[#86868B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="https://github.com/owner/repository  or  owner/repo"
              className="ios-input w-full pl-11 pr-4 py-3 rounded-full text-[13px] font-mono placeholder:text-[#86868B]"
            />
          </div>
          <input
            type="text"
            maxLength={8}
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value.toUpperCase())}
            placeholder="Stream Key (opt)"
            className="ios-input sm:w-40 px-4 py-3 rounded-full text-[12px] font-mono uppercase placeholder:text-[#86868B]"
          />
          <button
            type="submit"
            disabled={connecting}
            className="ios-btn-primary px-6 py-3 rounded-full text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
          >
            {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{connecting ? 'Connecting...' : 'Track Repository'}</span>
          </button>
        </form>

        <div className="relative z-10 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-[#86868B] font-medium">Try public repo:</span>
          {SAMPLE_REPOS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setRepoInput(s.url)}
              className="px-3 py-1 rounded-full bg-white/80 dark:bg-white/[0.08] border border-black/[0.07] dark:border-white/[0.1] font-mono text-[#0071E3] dark:text-[#0A84FF] hover:scale-[1.03] transition-transform cursor-pointer"
            >
              {s.label}
            </button>
          ))}
        </div>
      </SpotlightCard>

      {/* Main Layout: Tracked Streams (4 cols) + Live Repo Telemetry Cockpit (8 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Tracked Engineering Streams */}
        <div className="xl:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
              <h3 className="font-display text-[15px] font-bold text-gradient-ocean">
                Tracked Repositories ({projects.length})
              </h3>
            </div>
          </div>

          <div className="space-y-3">
            {projects.map((p) => {
              const isSelected = activeProject?._id === p._id;
              const linkedCount = tasks.filter(
                (t) => (typeof t.projectId === 'string' ? t.projectId : t.projectId?._id) === p._id
              ).length;
              const isEditing = editingRepoId === p._id;

              return (
                <SpotlightCard
                  key={p._id}
                  onClick={() => setSelectedProjectId(p._id)}
                  className={`ios-card ios-card-interactive rounded-[22px] p-4 space-y-2.5 cursor-pointer ${
                    isSelected ? 'ring-2 ring-[#007AFF]/45' : ''
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-mono text-[12px] font-bold" style={{ color: p.color }}>
                        {p.key}
                      </span>
                      <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] font-mono text-[10px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                      {linkedCount} tickets
                    </span>
                  </div>

                  {isEditing ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="relative z-10 flex gap-1.5 pt-1"
                    >
                      <input
                        type="text"
                        value={editRepoUrl}
                        onChange={(e) => setEditRepoUrl(e.target.value)}
                        placeholder="https://github.com/owner/repo"
                        className="ios-input flex-1 px-3 py-1.5 rounded-full text-[11px] font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveInlineRepo(p._id)}
                        className="px-3 py-1.5 rounded-full bg-[#34C759] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRepoId(null)}
                        className="px-2.5 py-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[11px] cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                        {p.repoUrl || 'No repository linked'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingRepoId(p._id);
                          setEditRepoUrl(p.repoUrl || '');
                        }}
                        className="text-[#0071E3] dark:text-[#0A84FF] font-semibold hover:underline shrink-0 cursor-pointer"
                      >
                        {p.repoUrl ? 'Change' : 'Attach Link'}
                      </button>
                    </div>
                  )}
                </SpotlightCard>
              );
            })}
          </div>
        </div>

        {/* Right: Live Repo Telemetry Cockpit */}
        <div className="xl:col-span-8 ios-card rounded-[28px] p-6 space-y-5">
          {activeProject ? (
            <>
              {/* Repo Stats Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] pb-5">
                <div className="flex items-center gap-3.5 min-w-0">
                  {pulse?.stats?.ownerAvatar ? (
                    <img
                      src={pulse.stats.ownerAvatar}
                      alt={pulse.stats.fullName}
                      className="w-12 h-12 rounded-[14px] border border-black/[0.08] dark:border-white/[0.12] shrink-0"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-[14px] flex items-center justify-center text-white font-mono font-bold text-sm shrink-0"
                      style={{ backgroundColor: activeProject.color }}
                    >
                      {activeProject.key}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-[19px] font-extrabold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                        {pulse?.stats?.fullName || activeProject.name}
                      </h3>
                      {pulse?.reachable ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> GitHub Live
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#5856D6]/12 text-[#4946C4] dark:text-[#7D7AFF] text-[10px] font-bold">
                          Workspace Stream
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] truncate mt-0.5">
                      {pulse?.stats?.description || activeProject.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {pulse?.stats && (
                    <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-full ios-grouped text-[11px] font-mono">
                      <span className="inline-flex items-center gap-1 text-[#FF9500] font-semibold">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {pulse.stats.stars.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#6E6E73] dark:text-[#A1A1A6]">
                        <GitFork className="w-3.5 h-3.5" />
                        {pulse.stats.forks.toLocaleString()}
                      </span>
                      <span className="text-[#0071E3] dark:text-[#0A84FF] font-semibold">
                        {pulse.stats.language}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => loadPulse(activeProject.repoUrl)}
                    disabled={loadingPulse || !activeProject.repoUrl}
                    className="p-2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer disabled:opacity-50"
                    title="Refresh repository telemetry"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingPulse ? 'animate-spin' : ''}`} />
                  </button>

                  {activeProject.repoUrl && (
                    <a
                      href={activeProject.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-[#007AFF]/12 text-[12px] font-semibold text-[#0071E3] dark:text-[#0A84FF] inline-flex items-center gap-1.5"
                    >
                      <span>Open Repo</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Branches Pill Strip */}
              {pulse?.branches && pulse.branches.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-[#86868B] flex items-center gap-1">
                    <GitBranch className="w-3.5 h-3.5" /> Branches:
                  </span>
                  {pulse.branches.map((b) => (
                    <span
                      key={b}
                      className="px-2.5 py-0.5 rounded-full ios-grouped font-mono text-[11px] text-[#1D1D1F] dark:text-[#E5E5EA]"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}

              {/* Sub-Navigation Segmented Control */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-0.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                  {(
                    [
                      { id: 'commits', label: `Commits (${pulse?.commits.length || 0})` },
                      { id: 'pulls', label: `Pull Requests (${pulse?.pulls.length || 0})` },
                      { id: 'issues', label: `Issues (${pulse?.issues.length || 0})` },
                      { id: 'tickets', label: `Sprint Tickets (${projectTasks.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveSubTab(tab.id)}
                      className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                        activeSubTab === tab.id
                          ? 'text-[#1D1D1F] dark:text-white'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {activeSubTab === tab.id && (
                        <motion.span
                          layoutId="repo-subtab-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-white dark:bg-[#2C2C2E] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab Content */}
              {loadingPulse ? (
                <div className="space-y-2.5 py-4">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-14 rounded-[16px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                  {activeSubTab === 'commits' &&
                    (pulse?.commits && pulse.commits.length > 0 ? (
                      pulse.commits.map((c) => (
                        <a
                          key={c.sha}
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="ios-grouped hover:border-[#007AFF]/40 flex items-center justify-between gap-3 p-3.5 rounded-[16px] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <GitCommit className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF] shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                                {c.message}
                              </div>
                              <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                                {c.author} · {formatRelativeTime(c.date)}
                              </div>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#2C2C2E] font-mono text-[11px] font-semibold text-[#0071E3] dark:text-[#0A84FF] shrink-0">
                            {c.sha}
                          </span>
                        </a>
                      ))
                    ) : (
                      <div className="p-6 rounded-[18px] ios-grouped text-center space-y-2">
                        <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {pulse?.reason
                            ? 'Live GitHub commits unavailable for this URL'
                            : 'No recent commits fetched'}
                        </div>
                        <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                          Attach a public GitHub URL (e.g., <code className="font-mono">https://github.com/vitejs/vite</code>) or check <strong>Sprint Tickets</strong> ({projectTasks.length} tracked).
                        </p>
                      </div>
                    ))}

                  {activeSubTab === 'pulls' &&
                    (pulse?.pulls && pulse.pulls.length > 0 ? (
                      pulse.pulls.map((pr) => (
                        <div
                          key={pr.number}
                          className="ios-grouped flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[16px]"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <GitPullRequest className="w-4 h-4 text-[#34C759] shrink-0" />
                            <div className="min-w-0">
                              <a
                                href={pr.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:underline truncate block"
                              >
                                #{pr.number} · {pr.title}
                              </a>
                              <div className="text-[11px] font-mono text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                                {pr.author} · branch: {pr.branch || 'pr'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={importingId === `pr-${pr.number}`}
                            onClick={async () => {
                              setImportingId(`pr-${pr.number}`);
                              try {
                                await onImportToTask({
                                  title: `PR #${pr.number}: ${pr.title}`.slice(0, 180),
                                  description: `Imported from ${activeProject.repoUrl} PR #${pr.number}`,
                                  projectId: activeProject._id,
                                  gitBranch: pr.branch,
                                  prUrl: pr.url,
                                  prStatus: pr.state === 'draft' ? 'draft' : 'open',
                                });
                              } finally {
                                setImportingId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-full bg-[#007AFF]/12 hover:bg-[#007AFF]/22 text-[#0071E3] dark:text-[#0A84FF] text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            {importingId === `pr-${pr.number}` ? 'Importing...' : '+ Import to Sprint'}
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 rounded-[18px] ios-grouped text-center text-[12px] text-[#86868B]">
                        No open Pull Requests loaded for this repository.
                      </div>
                    ))}

                  {activeSubTab === 'issues' &&
                    (pulse?.issues && pulse.issues.length > 0 ? (
                      pulse.issues.map((iss) => (
                        <div
                          key={iss.number}
                          className="ios-grouped flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[16px]"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <a
                              href={iss.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:underline truncate block"
                            >
                              #{iss.number} · {iss.title}
                            </a>
                            <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                              <span>by {iss.author}</span>
                              {iss.labels.map((lbl) => (
                                <span
                                  key={lbl}
                                  className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[10px]"
                                >
                                  {lbl}
                                </span>
                              ))}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={importingId === `iss-${iss.number}`}
                            onClick={async () => {
                              setImportingId(`iss-${iss.number}`);
                              try {
                                await onImportToTask({
                                  title: `Issue #${iss.number}: ${iss.title}`.slice(0, 180),
                                  description: `Imported from ${activeProject.repoUrl} Issue #${iss.number} (${iss.url})`,
                                  projectId: activeProject._id,
                                  gitBranch: `fix/gh-${iss.number}`,
                                  prUrl: iss.url,
                                  prStatus: 'none',
                                });
                              } finally {
                                setImportingId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-full bg-[#34C759]/14 hover:bg-[#34C759]/24 text-[#1B8A3A] dark:text-[#30D158] text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            {importingId === `iss-${iss.number}` ? 'Importing...' : '+ Add Ticket'}
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 rounded-[18px] ios-grouped text-center text-[12px] text-[#86868B]">
                        No open GitHub Issues loaded for this repository.
                      </div>
                    ))}

                  {activeSubTab === 'tickets' &&
                    (projectTasks.length > 0 ? (
                      projectTasks.map((t) => {
                        const st = TASK_STATUS_META[t.status];
                        return (
                          <button
                            key={t._id}
                            type="button"
                            onClick={() => onInspectTask(t)}
                            className="w-full text-left ios-grouped hover:border-[#007AFF]/40 flex items-center justify-between gap-3 p-3.5 rounded-[16px] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[12px] font-bold text-gradient-ocean">
                                  {t.issueKey}
                                </span>
                                <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                                  {t.title}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                                {t.gitBranch || 'no branch'} · {t.assigneeId?.name || 'Unassigned'}
                              </div>
                            </div>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${st.pillClass}`}>
                              {st.label}
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-6 rounded-[18px] ios-grouped text-center text-[12px] text-[#86868B]">
                        No Sprint Tickets linked to this repository yet. Import a PR or Issue above!
                      </div>
                    ))}
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center text-[13px] text-[#86868B]">
              Select or connect a repository to view live Git telemetry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
