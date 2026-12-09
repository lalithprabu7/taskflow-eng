import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Check,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  api,
  getClientCycleLog,
  getStoredToken,
  subscribeClientCycle,
} from '../lib/api';
import {
  AuthVerifyResponse,
  RbacMatrixResponse,
  RequestCycleTelemetry,
  ServerCycleEntry,
  User,
  UserRole,
} from '../types';
import { SpotlightCard } from './SpotlightCard';

interface SecurityRbacViewProps {
  currentUser: User;
  onNotify: (toast: { title: string; body?: string; tone: 'info' | 'success' | 'alert' }) => void;
}

const TESTABLE_PERMISSIONS = [
  'task:create',
  'task:delete',
  'task:verify',
  'project:create',
  'project:update',
  'monitor:nudge',
  'user:manage',
];

export const SecurityRbacView: React.FC<SecurityRbacViewProps> = ({ currentUser, onNotify }) => {
  const [verifyData, setVerifyData] = useState<AuthVerifyResponse | null>(null);
  const [verifyMeta, setVerifyMeta] = useState<RequestCycleTelemetry | null>(null);
  const [matrixData, setMatrixData] = useState<RbacMatrixResponse | null>(null);
  const [serverCycles, setServerCycles] = useState<ServerCycleEntry[]>([]);
  const [clientCycles, setClientCycles] = useState<RequestCycleTelemetry[]>(() => getClientCycleLog());
  const [testResult, setTestResult] = useState<{
    label: string;
    status: number;
    telemetry: RequestCycleTelemetry;
    payload: Record<string, unknown>;
  } | null>(null);

  const [copiedJwt, setCopiedJwt] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  const token = getStoredToken();

  const loadSecuritySnapshot = useCallback(async () => {
    setLoading(true);
    try {
      const [verifyRes, matrixRes] = await Promise.all([
        api.verifyAuth(),
        api.getRbacMatrix(),
      ]);
      if (verifyRes.res.ok) {
        setVerifyData(verifyRes.data as AuthVerifyResponse);
      }
      setVerifyMeta(verifyRes.telemetry);
      setMatrixData(matrixRes);

      if (currentUser.role === 'team_lead') {
        const cyclesRes = await api.getRequestCycles(15).catch(() => null);
        if (cyclesRes?.cycles) setServerCycles(cyclesRes.cycles);
      }
    } catch (err) {
      onNotify({
        title: 'Security probe error',
        body: err instanceof Error ? err.message : 'Unable to fetch RBAC state',
        tone: 'alert',
      });
    } finally {
      setLoading(false);
    }
  }, [currentUser.role, onNotify]);

  useEffect(() => {
    loadSecuritySnapshot();
    const unsub = subscribeClientCycle(() => setClientCycles(getClientCycleLog()));
    return unsub;
  }, [loadSecuritySnapshot]);

  const handleCopyToken = async () => {
    if (!token) return;
    await navigator.clipboard.writeText(token).catch(() => {});
    setCopiedJwt(true);
    setTimeout(() => setCopiedJwt(false), 1800);
  };

  const runLeadGuardTest = async () => {
    const { res, data, telemetry } = await api.testLeadRbac();
    setTestResult({
      label: "GET /api/auth/rbac/test-lead (requireRole('team_lead'))",
      status: res.status,
      telemetry,
      payload: data,
    });
    onNotify({
      title: res.ok ? 'RBAC Guard Passed (200)' : `RBAC Guard Blocked (${res.status})`,
      body: res.ok ? 'Team Lead role verified by middleware' : data.error,
      tone: res.ok ? 'success' : 'alert',
    });
  };

  const runPermissionTest = async (perm: string) => {
    const { res, data, telemetry } = await api.testPermission(perm);
    setTestResult({
      label: `GET /api/auth/rbac/test-permission/${perm}`,
      status: res.status,
      telemetry,
      payload: data,
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwLoading(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      onNotify({
        title: 'Password Updated',
        body: res.message,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Password Update Failed',
        body: err instanceof Error ? err.message : 'Invalid current password',
        tone: 'alert',
      });
    } finally {
      setPwLoading(false);
    }
  };

  const rolesOrder: UserRole[] = ['team_lead', 'engineer', 'qa', 'devops'];

  return (
    <div className="space-y-6">
      {/* Top Row: JWT Session & Live Middleware Verify */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SpotlightCard className="lg:col-span-7 ios-card rounded-[24px] p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[12px] bg-[#007AFF]/12 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center">
                <KeyRound className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="font-display text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  JWT & Authentication Middleware
                </h3>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  Live Express <code className="font-mono">requireAuth</code> + MongoDB verification
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadSecuritySnapshot}
              disabled={loading}
              className="px-3 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Verify Now
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.04] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                Auth Status
              </div>
              <div className="mt-1 text-[13px] font-bold text-[#1B8A3A] dark:text-[#30D158] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {verifyData?.authenticated ? 'Verified' : 'Checking...'}
              </div>
            </div>
            <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.04] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                RBAC Role
              </div>
              <div className="mt-1 text-[13px] font-mono font-bold text-[#0071E3] dark:text-[#64D2FF]">
                {currentUser.role}
              </div>
            </div>
            <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.04] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                Cycle Latency
              </div>
              <div className="mt-1 text-[13px] font-mono font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {verifyMeta?.responseTime || '—'}
              </div>
            </div>
            <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.04] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                Password Hash
              </div>
              <div className="mt-1 text-[13px] font-mono font-bold text-[#AF52DE]">
                bcrypt · 12x
              </div>
            </div>
          </div>

          {/* Token Box */}
          <div className="rounded-[16px] bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
              <span>Active Bearer JWT (localStorage)</span>
              <button
                type="button"
                onClick={handleCopyToken}
                className="flex items-center gap-1 text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
              >
                {copiedJwt ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedJwt ? 'Copied' : 'Copy JWT'}
              </button>
            </div>
            <div className="font-mono text-[11px] text-[#1D1D1F] dark:text-[#E5E5EA] break-all line-clamp-2 opacity-80">
              {token || 'No token stored'}
            </div>
            {verifyData?.tokenExpiresAt && (
              <div className="text-[11px] font-mono text-[#86868B]">
                Request ID: {verifyData.requestId} · Expires:{' '}
                {new Date(verifyData.tokenExpiresAt).toLocaleString()}
              </div>
            )}
          </div>
        </SpotlightCard>

        {/* bcrypt Password Security Update */}
        <SpotlightCard className="lg:col-span-5 ios-card rounded-[24px] p-5 md:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#AF52DE]/12 text-[#AF52DE] flex items-center justify-center">
              <Lock className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                bcrypt Password Security
              </h3>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                Re-hash credentials with 12-round bcrypt salt
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="ios-input w-full px-3.5 py-2 rounded-[12px] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6E6E73] dark:text-[#A1A1A6] mb-1">
                New Password (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="ios-input w-full px-3.5 py-2 rounded-[12px] text-[13px]"
              />
            </div>
            <button
              type="submit"
              disabled={pwLoading}
              className="ios-btn-primary w-full py-2.5 rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {pwLoading ? 'Hashing with bcrypt...' : 'Update Password (bcrypt 12x)'}
            </button>
          </form>
        </SpotlightCard>
      </div>

      {/* Middle Row: Live RBAC Permission Tester + Matrix */}
      <SpotlightCard className="ios-card rounded-[24px] p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#34C759]/12 text-[#1B8A3A] dark:text-[#30D158] flex items-center justify-center">
              <ShieldAlert className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                RBAC Authorization Matrix & Live Middleware Tester
              </h3>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                Click any permission or role guard to test live Express RBAC enforcement
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={runLeadGuardTest}
            className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-[12px] font-semibold hover:opacity-95 transition-opacity cursor-pointer"
          >
            Test requireRole(&apos;team_lead&apos;)
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {TESTABLE_PERMISSIONS.map((perm) => (
            <button
              key={perm}
              type="button"
              onClick={() => runPermissionTest(perm)}
              className="px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-[#007AFF]/12 hover:text-[#0071E3] dark:hover:text-[#64D2FF] text-[12px] font-mono font-semibold transition-colors cursor-pointer"
            >
              Test {perm}
            </button>
          ))}
        </div>

        {testResult && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-[16px] p-4 border text-[12px] font-mono space-y-1.5 ${
              testResult.status >= 200 && testResult.status < 300
                ? 'bg-[#34C759]/10 border-[#34C759]/30 text-[#1B8A3A] dark:text-[#30D158]'
                : 'bg-[#FF3B30]/10 border-[#FF3B30]/30 text-[#D70015] dark:text-[#FF453A]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
              <span>{testResult.label}</span>
              <span>
                HTTP {testResult.status} · {testResult.telemetry.responseTime} · req:
                {testResult.telemetry.requestId.slice(0, 8)}
              </span>
            </div>
            <pre className="text-[11px] overflow-x-auto whitespace-pre-wrap opacity-90">
              {JSON.stringify(testResult.payload, null, 2)}
            </pre>
          </motion.div>
        )}

        {matrixData && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {rolesOrder.map((roleKey) => {
              const isCurrent = roleKey === matrixData.currentRole;
              const perms = matrixData.matrix[roleKey] || [];
              return (
                <div
                  key={roleKey}
                  className={`rounded-[18px] p-4 border space-y-2.5 ${
                    isCurrent
                      ? 'bg-[#007AFF]/8 border-[#007AFF]/35'
                      : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] font-bold uppercase text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {roleKey}
                    </span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0071E3] text-white">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {perms.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#D1D1D6]"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SpotlightCard>

      {/* Bottom Row: Request-Response Cycle Middleware Live Stream */}
      <SpotlightCard className="ios-card rounded-[24px] p-5 md:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#FF9500]/12 text-[#FF9500] flex items-center justify-center">
              <Terminal className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Request-Response Cycle Middleware Telemetry
              </h3>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                Real-time <code className="font-mono">X-Request-Id</code>,{' '}
                <code className="font-mono">X-Response-Time</code>,{' '}
                <code className="font-mono">X-Auth-Status</code> &{' '}
                <code className="font-mono">X-RBAC-Role</code> headers
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#34C759]">
            <Activity className="w-3.5 h-3.5" />
            <span>{clientCycles.length} captured</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px] font-mono">
            <thead>
              <tr className="border-b border-black/[0.08] dark:border-white/[0.1] text-[#86868B] text-[10px] uppercase">
                <th className="py-2 pr-3">Method</th>
                <th className="py-2 pr-3">Endpoint</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Auth</th>
                <th className="py-2 pr-3">RBAC Role</th>
                <th className="py-2">Request ID</th>
              </tr>
            </thead>
            <tbody>
              {clientCycles.slice(0, 10).map((c, idx) => (
                <tr
                  key={`${c.requestId}-${idx}`}
                  className="border-b border-black/[0.04] dark:border-white/[0.05]"
                >
                  <td className="py-2 pr-3 font-bold text-[#0071E3] dark:text-[#64D2FF]">{c.method}</td>
                  <td className="py-2 pr-3 text-[#1D1D1F] dark:text-[#F5F5F7]">{c.path}</td>
                  <td
                    className={`py-2 pr-3 font-bold ${
                      c.statusCode >= 400 ? 'text-[#FF3B30]' : 'text-[#34C759]'
                    }`}
                  >
                    {c.statusCode}
                  </td>
                  <td className="py-2 pr-3 text-[#6E6E73] dark:text-[#A1A1A6]">{c.responseTime}</td>
                  <td className="py-2 pr-3">{c.authStatus}</td>
                  <td className="py-2 pr-3">{c.rbacRole}</td>
                  <td className="py-2 text-[#86868B]">{c.requestId.slice(0, 12)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {currentUser.role === 'team_lead' && serverCycles.length > 0 && (
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-[11px] font-mono text-[#86868B]">
            Server Ring Buffer: {serverCycles.length} recent requests recorded by Express{' '}
            <code>requestCycleMiddleware</code>.
          </div>
        )}
      </SpotlightCard>
    </div>
  );
};
