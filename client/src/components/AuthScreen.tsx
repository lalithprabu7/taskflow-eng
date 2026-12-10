import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  GitBranch,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { Building2, } from 'lucide-react';
import { api } from '../lib/api';
import { getInitials, PRESENCE_META } from '../lib/format';
import { AppLang, UI_COPY } from '../lib/i18n';
import { PresenceStatus, User, Workspace } from '../types';
import { SpotlightCard } from './SpotlightCard';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: User, workspace?: Workspace | null) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  lang: AppLang;
  onToggleLang: () => void;
}

interface DemoAccount {
  _id: string;
  name: string;
  email: string;
  role: User['role'];
  title: string;
  department: string;
  avatarColor: string;
  presenceStatus: PresenceStatus;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showcaseTab, setShowcaseTab] = useState<'telemetry' | 'kanban' | 'rings'>('telemetry');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('elango@taskflow.dev');
  const [password, setPassword] = useState('TaskFlow@2026');
  const [role, setRole] = useState<'team_lead' | 'engineer' | 'qa' | 'devops'>('engineer');
  const [department, setDepartment] = useState('Backend');
  const [workspaceMode, setWorkspaceMode] = useState<'join' | 'create'>('join');
  const [inviteCode, setInviteCode] = useState('SANGAM-HQ');
  const [workspaceName, setWorkspaceName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoadingEmail, setDemoLoadingEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [previewTick, setPreviewTick] = useState(2542);

  const t = UI_COPY[lang];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteParam = params.get('invite');
    if (inviteParam && inviteParam.trim()) {
      setMode('register');
      setWorkspaceMode('join');
      setInviteCode(inviteParam.trim().toUpperCase());
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => setPreviewTick((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    api
      .getDemoAccounts()
      .then((res) => setDemoAccounts(res.accounts || []))
      .catch((err) => {
        if (err instanceof Error && err.message) {
          setError(err.message);
        }
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({
              name,
              email,
              password,
              role,
              department,
              workspaceMode,
              inviteCode: workspaceMode === 'join' ? inviteCode.trim().toUpperCase() : undefined,
              workspaceName: workspaceMode === 'create' ? workspaceName.trim() : undefined,
            });
      onAuthenticated(res.token, res.user, res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setError(null);
    setDemoLoadingEmail(demoEmail);
    try {
      const res = await api.demoLogin(demoEmail);
      onAuthenticated(res.token, res.user, res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setDemoLoadingEmail(null);
    }
  };

  const ROLE_PREVIEW: Record<'team_lead' | 'engineer' | 'qa' | 'devops', string[]> = {
    team_lead: ['task:delete', 'monitor:nudge', 'project:create', 'task:assign', 'rbac:inspect'],
    engineer: ['task:create', 'task:update', 'session:manage', 'standup:create'],
    qa: ['task:create', 'task:verify', 'session:manage', 'standup:create'],
    devops: ['project:create', 'project:update', 'task:update', 'session:manage'],
  };

  const passwordScore =
    (password.length >= 6 ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/[0-9]/.test(password) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(password) ? 1 : 0);

  const strengthLabel =
    password.length === 0
      ? ''
      : passwordScore <= 1
      ? 'Weak'
      : passwordScore === 2
      ? 'Fair'
      : passwordScore === 3
      ? 'Strong'
      : 'Fortress';

  const mm = String(Math.floor((previewTick % 3600) / 60)).padStart(2, '0');
  const ss = String(previewTick % 60).padStart(2, '0');

  return (
    <div className="min-h-screen ambient-glow ios-texture flex flex-col justify-between relative overflow-hidden">
      {/* Breathing Apple Intelligence Ambient Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="ios-aura-orb absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-[#007AFF]/16 dark:bg-[#0A84FF]/24 blur-[120px]" />
        <div className="ios-aura-orb [animation-delay:4s] absolute top-1/4 -right-28 w-[480px] h-[480px] rounded-full bg-[#AF52DE]/15 dark:bg-[#BF5AF2]/22 blur-[120px]" />
        <div className="ios-aura-orb [animation-delay:8s] absolute -bottom-36 left-1/3 w-[440px] h-[440px] rounded-full bg-[#34C759]/12 dark:bg-[#30D158]/16 blur-[120px]" />
      </div>

      {/* Floating Apple-style Pill Navigation */}
      <div className="sticky top-0 z-20 pt-4 px-4 md:px-8">
        <nav className="max-w-6xl mx-auto ios-glass rounded-full px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-gradient-to-b from-[#1A8DFF] to-[#0071E3] flex items-center justify-center shadow-md shadow-[#0071E3]/25">
              <CheckCircle2 className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-[17px] font-extrabold tracking-tight text-gradient-apple">
              TaskFlow
            </span>
            <span className="hidden sm:inline-block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] pl-2.5 border-l border-black/10 dark:border-white/10">
              {t.brandSub}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Dynamic Island Telemetry Pill */}
            <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#1D1D1F] dark:bg-white/[0.1] text-white text-[11px] font-medium shadow-sm">
              <span className="flex items-end gap-0.5 h-2.5">
                <span className="w-0.5 h-2 bg-[#30D158] rounded-full ios-wave-bar" />
                <span className="w-0.5 h-2.5 bg-[#30D158] rounded-full ios-wave-bar [animation-delay:0.2s]" />
                <span className="w-0.5 h-1.5 bg-[#30D158] rounded-full ios-wave-bar [animation-delay:0.4s]" />
              </span>
              <span className="text-[#64D2FF] font-mono font-semibold">CORE-101</span>
              <span className="text-white/90 font-mono tabular-nums">00:{mm}:{ss}</span>
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              className="px-3.5 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/[0.09] dark:hover:bg-white/[0.16] text-[12px] font-semibold text-[#0071E3] dark:text-[#0A84FF] transition-all cursor-pointer"
            >
              {lang === 'en' ? 'தமிழ்' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle iOS appearance"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/[0.09] dark:hover:bg-white/[0.16] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition-all cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#5856D6]" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FF9F0A]" />
                  <span>Light</span>
                </>
              )}
            </button>
          </div>
        </nav>
      </div>

      {/* Main Content Grid */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-5 py-8 md:px-8 md:py-12">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Apple Keynote Hero & Interactive 3-Tab macOS Cockpit */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full ios-card text-[12px] font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#AF52DE]" />
              <span className="text-gradient-royal">{t.heroBadge}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] text-[10px] font-bold">
                OS 2.4
              </span>
            </div>

            <div className="space-y-3.5">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[62px] font-extrabold tracking-[-0.044em] text-[#1D1D1F] dark:text-[#F5F5F7] leading-[1.0]">
                {t.heroLine1}{' '}
                <span className="text-gradient-apple">{t.heroLine2}</span>
              </h1>

              <p className="text-[#6E6E73] dark:text-[#A1A1A6] text-[15px] md:text-[17px] leading-relaxed max-w-xl">
                {t.heroDesc}
              </p>
            </div>

            {/* Interactive 3-Tab macOS Keynote Cockpit Window */}
            <SpotlightCard className="ios-glass rounded-[28px] p-5 space-y-4">
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
                  <span className="ml-2 text-[11px] font-mono font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                    taskflow.os
                  </span>
                </div>

                {/* Interactive Showcase Switcher */}
                <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                  {(
                    [
                      { id: 'telemetry', label: 'Live Telemetry' },
                      { id: 'kanban', label: 'Liquid Kanban' },
                      { id: 'rings', label: 'Activity Rings' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setShowcaseTab(tab.id)}
                      className={`relative px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                        showcaseTab === tab.id
                          ? 'text-[#1D1D1F] dark:text-white'
                          : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {showcaseTab === tab.id && (
                        <motion.span
                          layoutId="hero-cockpit-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-white dark:bg-[#2C2C2E] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative z-10 min-h-[128px]">
                <AnimatePresence mode="wait">
                  {showcaseTab === 'telemetry' && (
                    <motion.div
                      key="telemetry"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center"
                    >
                      <div className="sm:col-span-7 space-y-2">
                        {[
                          {
                            name: 'Kayalvizhi Natarajan',
                            task: 'CORE-101 · Token Rotation',
                            time: `00:${mm}:${ss}`,
                            color: '#34C759',
                          },
                          {
                            name: 'Kabilan Sundaram',
                            task: 'UI-102 · Liquid Kanban PR',
                            time: '00:26:14',
                            color: '#5856D6',
                          },
                          {
                            name: 'Senthilvelan Murugan',
                            task: 'CORE-104 · Socket Harness',
                            time: '00:19:08',
                            color: '#FF9500',
                          },
                        ].map((row) => (
                          <div
                            key={row.name}
                            className="ios-card rounded-[14px] px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0 animate-pulse"
                                style={{ backgroundColor: row.color }}
                              />
                              <div className="min-w-0">
                                <div className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                                  {row.name}
                                </div>
                                <div className="text-[10px] font-mono text-[#86868B] truncate">
                                  {row.task}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-[#1B8A3A] dark:text-[#30D158] tabular-nums shrink-0">
                              {row.time}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="sm:col-span-5 ios-card rounded-[18px] p-3.5 space-y-2 h-full flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                            Velocity Pulse
                          </span>
                          <span className="font-display font-extrabold text-gradient-emerald">+28%</span>
                        </div>
                        <svg viewBox="0 0 180 62" className="w-full h-16">
                          <defs>
                            <linearGradient id="heroSpark" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#007AFF" />
                              <stop offset="50%" stopColor="#AF52DE" />
                              <stop offset="100%" stopColor="#34C759" />
                            </linearGradient>
                            <linearGradient id="heroSparkFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#007AFF" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#007AFF" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <polygon
                            points="4,58 4,48 30,40 56,43 84,24 112,28 140,14 174,8 174,58"
                            fill="url(#heroSparkFill)"
                          />
                          <polyline
                            fill="none"
                            stroke="url(#heroSpark)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points="4,48 30,40 56,43 84,24 112,28 140,14 174,8"
                          />
                          <circle cx="174" cy="8" r="4.5" fill="#34C759" />
                          <circle cx="174" cy="8" r="9" fill="#34C759" fillOpacity="0.22" />
                        </svg>
                        <div className="text-[10px] font-mono text-[#86868B]">
                          p95 latency: 14ms · 100 sockets
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {showcaseTab === 'kanban' && (
                    <motion.div
                      key="kanban"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                    >
                      {[
                        {
                          key: 'CORE-101',
                          title: 'JWT Refresh Token Rotation',
                          badge: 'CI Passing',
                          badgeCls: 'text-[#1B8A3A] bg-[#34C759]/12',
                          owner: 'Kayalvizhi',
                        },
                        {
                          key: 'UI-102',
                          title: 'iOS Spring Kanban Board',
                          badge: 'In Review',
                          badgeCls: 'text-[#4946C4] bg-[#5856D6]/12',
                          owner: 'Kabilan',
                        },
                        {
                          key: 'INFRA-103',
                          title: 'K8s TLS Cert-Manager',
                          badge: 'Blocked',
                          badgeCls: 'text-[#D70015] bg-[#FF3B30]/12',
                          owner: 'Thamizharasi',
                        },
                      ].map((card) => (
                        <div key={card.key} className="ios-card rounded-[16px] p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold text-gradient-ocean">
                              {card.key}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${card.badgeCls}`}>
                              {card.badge}
                            </span>
                          </div>
                          <div className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] leading-snug">
                            {card.title}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] font-mono text-[#86868B]">
                            <GitBranch className="w-3 h-3" />
                            <span>{card.owner}</span>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}

                  {showcaseTab === 'rings' && (
                    <motion.div
                      key="rings"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="flex flex-wrap items-center justify-between gap-4 ios-card rounded-[18px] p-4"
                    >
                      <div className="flex items-center gap-4">
                        <svg width="84" height="84" className="-rotate-90 shrink-0">
                          {[
                            { r: 34, pct: 82, color: '#007AFF' },
                            { r: 25, pct: 68, color: '#34C759' },
                            { r: 16, pct: 74, color: '#AF52DE' },
                          ].map((ring) => {
                            const circ = 2 * Math.PI * ring.r;
                            const offset = circ - (ring.pct / 100) * circ;
                            return (
                              <g key={ring.r}>
                                <circle
                                  cx="42"
                                  cy="42"
                                  r={ring.r}
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="6.5"
                                  className="text-black/[0.06] dark:text-white/[0.1]"
                                />
                                <circle
                                  cx="42"
                                  cy="42"
                                  r={ring.r}
                                  fill="none"
                                  stroke={ring.color}
                                  strokeWidth="6.5"
                                  strokeLinecap="round"
                                  strokeDasharray={circ}
                                  strokeDashoffset={offset}
                                />
                              </g>
                            );
                          })}
                        </svg>
                        <div className="space-y-1">
                          <div className="font-display text-[15px] font-bold text-gradient-apple">
                            Cycle 24 Vitality Rings
                          </div>
                          <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                            82% Squad Active · 68% Deep Focus · 74% Sprint Done
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 text-[11px] font-mono">
                        <span className="px-2.5 py-1 rounded-full bg-[#007AFF]/10 text-[#0071E3] dark:text-[#0A84FF] font-semibold">
                          CORE 92%
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] font-semibold">
                          UI 88%
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </SpotlightCard>

            {/* Apple Bento Feature Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {[
                {
                  icon: Activity,
                  title: 'Live TL Monitor',
                  desc: 'Ticking focus clocks & live squad pulse',
                  tint: 'text-[#007AFF] bg-[#007AFF]/10',
                  titleCls: 'text-gradient-ocean',
                },
                {
                  icon: Cpu,
                  title: 'Liquid Kanban',
                  desc: 'Spring-physics board with PR & CI telemetry',
                  tint: 'text-[#5856D6] bg-[#5856D6]/10',
                  titleCls: 'text-gradient-royal',
                },
                {
                  icon: ShieldCheck,
                  title: 'Instant Unblock',
                  desc: 'Zero-latency Socket.IO escalation alerts',
                  tint: 'text-[#34C759] bg-[#34C759]/12',
                  titleCls: 'text-gradient-emerald',
                },
              ].map((item) => (
                <SpotlightCard
                  key={item.title}
                  className="ios-card ios-card-interactive rounded-[22px] p-4 space-y-2"
                >
                  <div className={`relative z-10 w-8 h-8 rounded-[10px] flex items-center justify-center ${item.tint}`}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div className={`relative z-10 font-display text-[14px] font-bold ${item.titleCls}`}>
                    {item.title}
                  </div>
                  <div className="relative z-10 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] leading-snug">
                    {item.desc}
                  </div>
                </SpotlightCard>
              ))}
            </div>

            {/* 1-Click Instant Tamil Team Switcher (All 6 Tamil Engineers) */}
            {demoAccounts.length > 0 && (
              <div className="ios-glass rounded-[26px] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    <Zap className="w-3.5 h-3.5 text-[#FF9500]" />
                    <span className="font-display text-[13px] font-bold text-gradient-ocean">
                      {t.instantDemo}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#86868B]">
                    {demoAccounts.length} Tamil Engineers
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {demoAccounts.map((acc) => {
                    const meta = PRESENCE_META[acc.presenceStatus] || PRESENCE_META.active;
                    const isTL = acc.role === 'team_lead';
                    return (
                      <button
                        key={acc._id}
                        type="button"
                        disabled={demoLoadingEmail !== null}
                        onClick={() => handleDemoLogin(acc.email)}
                        className="group ios-card ios-card-interactive flex items-center gap-3 p-3 rounded-[16px] text-left cursor-pointer disabled:opacity-60"
                      >
                        <div className="relative shrink-0">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold text-white shadow-xs"
                            style={{ backgroundColor: acc.avatarColor }}
                          >
                            {getInitials(acc.name)}
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#1C1C1E] ${meta.dotClass}`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                              {acc.name}
                            </span>
                            {isTL && (
                              <span className="px-1.5 py-0.5 text-[9px] font-semibold uppercase rounded-full bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF]">
                                TL
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
                            {acc.title}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#86868B] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>

          {/* Right iOS Sign-In Sheet with Iridescent Top Accent */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5"
          >
            <div className="relative overflow-hidden ios-glass rounded-[32px] p-7 md:p-9 max-w-[430px] mx-auto">
              <div className="ios-iridescent-line absolute inset-x-0 top-0 h-[3px]" />

              <div className="flex flex-col items-center text-center mb-6 space-y-3">
                <div className="w-13 h-13 rounded-[16px] bg-gradient-to-b from-[#1A8DFF] to-[#0071E3] flex items-center justify-center shadow-lg shadow-[#0071E3]/28">
                  <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="font-display text-[22px] font-extrabold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {mode === 'login' ? t.signInTitle : t.signUpTitle}
                  </h2>
                  <p className="text-[13px] font-semibold mt-0.5">
                    <span className="text-gradient-royal">வணக்கம்</span>{' '}
                    <span className="text-[#86868B] font-normal">· Workspace Portal</span>
                  </p>
                </div>

                {/* iOS Segmented Control */}
                <div className="w-full grid grid-cols-2 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.04] dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      if (!email) setEmail('elango@taskflow.dev');
                      if (!password) setPassword('TaskFlow@2026');
                    }}
                    className={`py-1.5 text-[13px] font-semibold rounded-full transition-all cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-sm'
                        : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                      if (email === 'elango@taskflow.dev') setEmail('');
                      if (password === 'TaskFlow@2026') setPassword('');
                    }}
                    className={`py-1.5 text-[13px] font-semibold rounded-full transition-all cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-sm'
                        : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-4 px-4 py-3 rounded-[14px] bg-[#FF3B30]/10 border border-[#FF3B30]/25 text-[#D70015] dark:text-[#FF453A] text-[13px]">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-name"
                        name="name"
                        autoComplete="name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Thamizhvendhan Arasu"
                        className="ios-input w-full pl-10 pr-3.5 py-2.5 rounded-[14px] text-[14px] placeholder:text-[#86868B]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email"
                      name="email"
                      autoComplete="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elango@taskflow.dev"
                      className="ios-input w-full pl-10 pr-3.5 py-2.5 rounded-[14px] text-[14px] placeholder:text-[#86868B]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                      Password
                    </label>
                    {mode === 'register' && password.length > 0 && (
                      <span
                        className={`text-[11px] font-semibold ${
                          passwordScore <= 1
                            ? 'text-[#FF3B30]'
                            : passwordScore === 2
                            ? 'text-[#FF9500]'
                            : 'text-[#34C759]'
                        }`}
                      >
                        {strengthLabel} · bcrypt 12x
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      name="password"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'register' ? 6 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'Min 6 chars (e.g. Dev@2026)' : '••••••••'}
                      className="ios-input w-full pl-10 pr-10 py-2.5 rounded-[14px] text-[14px] placeholder:text-[#86868B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {mode === 'register' && (
                    <div className="mt-2 grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-all ${
                            passwordScore >= step
                              ? passwordScore <= 1
                                ? 'bg-[#FF3B30]'
                                : passwordScore === 2
                                ? 'bg-[#FF9500]'
                                : 'bg-[#34C759]'
                              : 'bg-black/[0.08] dark:bg-white/[0.1]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="auth-role" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                          Role (RBAC)
                        </label>
                        <select
                          id="auth-role"
                          name="role"
                          value={role}
                          onChange={(e) => setRole(e.target.value as typeof role)}
                          className="ios-input w-full px-3 py-2.5 rounded-[14px] text-[13px]"
                        >
                          <option value="engineer">Engineer</option>
                          <option value="team_lead">Team Lead</option>
                          <option value="devops">DevOps / SRE</option>
                          <option value="qa">QA Engineer</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="auth-squad" className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                          Squad
                        </label>
                        <select
                          id="auth-squad"
                          name="department"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="ios-input w-full px-3 py-2.5 rounded-[14px] text-[13px]"
                        >
                          <option value="Backend">Backend</option>
                          <option value="Frontend">Frontend</option>
                          <option value="Platform">Platform</option>
                          <option value="DevOps">DevOps</option>
                          <option value="QA">QA</option>
                          <option value="Security">Security</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                          <Building2 className="w-3.5 h-3.5 text-[#007AFF]" />
                          Organization Workspace (250 Seats)
                        </span>
                        <div className="inline-flex p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                          <button
                            type="button"
                            onClick={() => setWorkspaceMode('join')}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                              workspaceMode === 'join'
                                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-2xs'
                                : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                            }`}
                          >
                            Join via Invite
                          </button>
                          <button
                            type="button"
                            onClick={() => setWorkspaceMode('create')}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                              workspaceMode === 'create'
                                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-2xs'
                                : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                            }`}
                          >
                            Create Org
                          </button>
                        </div>
                      </div>

                      {workspaceMode === 'join' ? (
                        <div>
                          <label htmlFor="auth-invite-code" className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                            Workspace Invite Code
                          </label>
                          <input
                            id="auth-invite-code"
                            name="inviteCode"
                            type="text"
                            required
                            value={inviteCode}
                            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                            placeholder="SANGAM-HQ"
                            className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px] font-mono uppercase tracking-wider"
                          />
                        </div>
                      ) : (
                        <div>
                          <label htmlFor="auth-workspace-name" className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                            New Organization Name
                          </label>
                          <input
                            id="auth-workspace-name"
                            name="workspaceName"
                            type="text"
                            required
                            minLength={2}
                            value={workspaceName}
                            onChange={(e) => setWorkspaceName(e.target.value)}
                            placeholder="Acme Cloud Engineering"
                            className="ios-input w-full px-3 py-2 rounded-[12px] text-[13px]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                        <span className="flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-[#007AFF]" />
                          JWT + RBAC Permissions Granted
                        </span>
                        <span className="font-mono text-[10px] text-[#34C759]">Auto-signed</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ROLE_PREVIEW[role].map((perm) => (
                          <span
                            key={perm}
                            className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#007AFF]/10 text-[#0071E3] dark:text-[#64D2FF]"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="ios-btn-primary w-full py-3 px-5 rounded-full font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
                >
                  <span>
                    {loading
                      ? 'Authenticating...'
                      : mode === 'login'
                      ? t.signInBtn
                      : t.signUpBtn}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-6 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-[12px] text-[#86868B]">
                <span>
                  Demo password:{' '}
                  <code className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    TaskFlow@2026
                  </code>
                </span>
                <span className="font-mono text-[11px]">bcrypt + JWT + RBAC</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
