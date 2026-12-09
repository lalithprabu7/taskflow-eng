import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, CheckCircle2, Download, Flame, Layers } from 'lucide-react';
import { formatMinutesHuman, getInitials, TASK_STATUS_META } from '../lib/format';
import { AnalyticsData, TaskStatus } from '../types';

interface AnalyticsViewProps {
  analytics: AnalyticsData | null;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ analytics }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverStream, setHoverStream] = useState<string | null>(null);
  const [workloadSort, setWorkloadSort] = useState<'load' | 'logged'>('load');

  if (!analytics) {
    return (
      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-[1480px] mx-auto">
        <div className="h-72 rounded-[24px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse" />
        <div className="h-72 rounded-[24px] bg-black/[0.04] dark:bg-white/[0.06] animate-pulse" />
      </div>
    );
  }

  // SVG Burndown calculation
  const width = 560;
  const height = 220;
  const padX = 36;
  const padY = 22;
  const maxVal = Math.max(10, ...analytics.burndown.map((d) => Math.max(d.ideal, d.actual)));

  const coords = analytics.burndown.map((d, idx) => {
    const x = padX + (idx / Math.max(1, analytics.burndown.length - 1)) * (width - padX * 2);
    const yIdeal = height - padY - (d.ideal / maxVal) * (height - padY * 2);
    const yActual = height - padY - (d.actual / maxVal) * (height - padY * 2);
    return { x, yIdeal, yActual, day: d.day, ideal: d.ideal, actual: d.actual };
  });

  const idealPoints = coords.map((c) => `${c.x},${c.yIdeal}`).join(' ');
  const actualPoints = coords.map((c) => `${c.x},${c.yActual}`).join(' ');
  const areaPolygon =
    coords.length > 0
      ? `${coords[0].x},${height - padY} ${actualPoints} ${coords[coords.length - 1].x},${height - padY}`
      : '';

  const exportSprintCsv = () => {
    const header = ['Engineer,Department,Active Tasks,Completed Tasks,Assigned Points,Assigned Hours,Logged Hours,Capacity Hours'];
    const rows = analytics.workload.map((w) =>
      [`"${w.name}"`, w.department, w.activeTasks, w.completedTasks, w.assignedPoints, w.assignedHours, w.loggedHours, w.capacityHours].join(',')
    );
    const blob = new Blob([[...header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taskflow-sprint-workload-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 md:p-6 max-w-[1480px] mx-auto space-y-6 pb-24 md:pb-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
          Live telemetry export &amp; cycle burndown metrics
        </div>
        <button
          type="button"
          onClick={exportSprintCsv}
          className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
          <span>Export Workload CSV</span>
        </button>
      </div>

      {/* Top Sprint Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ios-card ios-card-interactive rounded-[24px] p-5">
          <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Active Cycle</div>
          <div className="font-display mt-1.5 text-[16px] font-bold text-gradient-apple truncate">
            {analytics.activeSprint?.name || 'Cycle 24'}
          </div>
          <div className="mt-1.5 text-[12px] text-[#86868B] line-clamp-1">
            {analytics.activeSprint?.goal}
          </div>
        </div>
        <div className="ios-card ios-card-interactive rounded-[24px] p-5">
          <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Story Points Shipped</div>
          <div className="font-display mt-1.5 text-[28px] font-extrabold tracking-[-0.03em] text-gradient-emerald tabular-nums leading-none">
            {analytics.completedPoints} / {analytics.totalPoints} pt
          </div>
          <div className="mt-2 text-[12px] text-[#1B8A3A] dark:text-[#30D158] font-semibold">
            {analytics.completionRate}% sprint completion
          </div>
        </div>
        <div className="ios-card ios-card-interactive rounded-[24px] p-5">
          <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Tracked Tickets</div>
          <div className="font-display mt-1.5 text-[28px] font-extrabold tracking-[-0.03em] text-gradient-ocean tabular-nums leading-none">
            {analytics.totalTasks}
          </div>
          <div className="mt-2 text-[12px] text-[#86868B]">
            {analytics.statusCounts.in_progress} in progress · {analytics.statusCounts.in_review} in review
          </div>
        </div>
        <div className="ios-card ios-card-interactive rounded-[24px] p-5">
          <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">Focus Sessions Recorded</div>
          <div className="font-display mt-1.5 text-[28px] font-extrabold tracking-[-0.03em] text-gradient-royal tabular-nums leading-none">
            {analytics.totalSessionsCount}
          </div>
          <div className="mt-2 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF]">
            Live telemetry stream
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* SVG Gradient Area Burndown */}
        <div className="lg:col-span-7 ios-card rounded-[26px] p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
              <h2 className="font-display text-[16px] font-bold tracking-tight text-gradient-ocean">
                Cycle Burndown (Story Points)
              </h2>
            </div>
            <div className="flex items-center gap-4 text-[12px]">
              <span className="flex items-center gap-1.5 text-[#86868B]">
                <span className="w-3 h-0.5 bg-[#8E8E93] inline-block" /> Ideal
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-[#0071E3] dark:text-[#0A84FF]">
                <span className="w-3 h-0.5 bg-gradient-to-r from-[#007AFF] to-[#AF52DE] inline-block" /> Actual
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto relative">
            {hoverIdx !== null && coords[hoverIdx] && (
              <div className="mb-2 inline-flex items-center gap-3 px-3.5 py-1.5 rounded-full ios-glass text-[11px] font-mono">
                <span className="font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {coords[hoverIdx].day}
                </span>
                <span className="text-[#86868B]">Ideal: {coords[hoverIdx].ideal} pt</span>
                <span className="font-semibold text-[#0071E3] dark:text-[#0A84FF]">
                  Actual: {coords[hoverIdx].actual} pt
                </span>
              </div>
            )}
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-60">
              <defs>
                <linearGradient id="appleBurnLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#007AFF" />
                  <stop offset="55%" stopColor="#5856D6" />
                  <stop offset="100%" stopColor="#AF52DE" />
                </linearGradient>
                <linearGradient id="appleBurnFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#007AFF" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#007AFF" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padY + t * (height - padY * 2);
                const val = Math.round(maxVal * (1 - t));
                return (
                  <g key={t}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={width - padX}
                      y2={y}
                      stroke="currentColor"
                      className="text-black/[0.06] dark:text-white/[0.08]"
                      strokeDasharray="4 4"
                    />
                    <text x={8} y={y + 4} fill="#86868B" fontSize="10" fontFamily="SF Mono, JetBrains Mono, monospace">
                      {val}
                    </text>
                  </g>
                );
              })}

              {areaPolygon && <polygon points={areaPolygon} fill="url(#appleBurnFill)" />}

              <polyline
                fill="none"
                stroke="#8E8E93"
                strokeWidth="2"
                strokeDasharray="6 4"
                points={idealPoints}
              />

              <polyline
                fill="none"
                stroke="url(#appleBurnLine)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={actualPoints}
              />

              {hoverIdx !== null && coords[hoverIdx] && (
                <line
                  x1={coords[hoverIdx].x}
                  y1={padY}
                  x2={coords[hoverIdx].x}
                  y2={height - padY}
                  stroke="#007AFF"
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                />
              )}

              {coords.map((c, i) => (
                <g
                  key={c.day}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="cursor-pointer"
                >
                  <circle cx={c.x} cy={c.yActual} r="14" fill="transparent" />
                  <circle
                    cx={c.x}
                    cy={c.yActual}
                    r={hoverIdx === i ? '9' : '7'}
                    fill="#007AFF"
                    fillOpacity={hoverIdx === i ? '0.28' : '0.16'}
                  />
                  <circle
                    cx={c.x}
                    cy={c.yActual}
                    r={hoverIdx === i ? '5.5' : '4.5'}
                    fill="#007AFF"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={c.x}
                    y={height - 4}
                    textAnchor="middle"
                    fill={hoverIdx === i ? '#007AFF' : '#86868B'}
                    fontWeight={hoverIdx === i ? '700' : '500'}
                    fontSize="10"
                    fontFamily="SF Mono, JetBrains Mono, monospace"
                  >
                    {c.day}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* 7-Day Cycle Focus Heatmap Strip */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#6E6E73] dark:text-[#A1A1A6]">
                Cycle Daily Burn Intensity
              </span>
              <span className="font-mono text-[#86868B]">Ideal vs Actual</span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {coords.map((c, idx) => {
                const delta = Math.max(0, c.ideal - c.actual);
                const intensity = Math.min(1, 0.25 + delta / Math.max(8, maxVal * 0.5));
                return (
                  <div
                    key={c.day}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="rounded-[12px] p-2 text-center border border-black/[0.05] dark:border-white/[0.08] transition-transform hover:scale-105 cursor-pointer"
                    style={{
                      backgroundColor: `rgba(0, 122, 255, ${intensity.toFixed(2)})`,
                    }}
                  >
                    <div className="font-mono text-[10px] font-bold text-white drop-shadow-2xs">
                      {c.day}
                    </div>
                    <div className="font-mono text-[11px] font-extrabold text-white/95 tabular-nums">
                      {c.actual}p
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Status Distribution & Streams */}
        <div className="lg:col-span-5 ios-card rounded-[26px] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#5856D6]" />
            <h2 className="font-display text-[16px] font-bold tracking-tight text-gradient-royal">
              Pipeline Distribution
            </h2>
          </div>

          <div className="space-y-3">
            {(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((st) => {
              const count = analytics.statusCounts[st] || 0;
              const pct = analytics.totalTasks > 0 ? Math.round((count / analytics.totalTasks) * 100) : 0;
              const meta = TASK_STATUS_META[st];
              return (
                <div key={st} className="space-y-1.5">
                  <div className="flex justify-between text-[12px]">
                    <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{meta.label}</span>
                    <span className="font-mono text-[#86868B]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                By Engineering Stream
              </div>
              <span className="text-[10px] font-mono text-[#86868B]">Hover slice</span>
            </div>

            {/* Interactive SVG Donut Chart + Stream List */}
            {(() => {
              const streamTotal = Math.max(
                1,
                analytics.projectBreakdown.reduce((s, p) => s + p.total, 0)
              );
              const r = 34;
              const circ = 2 * Math.PI * r;
              let acc = 0;
              const activeStream =
                analytics.projectBreakdown.find((p) => p.key === hoverStream) ||
                analytics.projectBreakdown[0];

              return (
                <div className="flex items-center gap-4">
                  <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                    <svg width="96" height="96" className="-rotate-90">
                      {analytics.projectBreakdown.map((p) => {
                        const segLen = (p.total / streamTotal) * circ;
                        const dashOffset = -acc;
                        acc += segLen;
                        const isHov = hoverStream === p.key;
                        return (
                          <circle
                            key={p.key}
                            cx="48"
                            cy="48"
                            r={r}
                            fill="none"
                            stroke={p.color}
                            strokeWidth={isHov ? 13 : 10}
                            strokeDasharray={`${Math.max(0, segLen - 3)} ${circ}`}
                            strokeDashoffset={dashOffset}
                            onMouseEnter={() => setHoverStream(p.key)}
                            onMouseLeave={() => setHoverStream(null)}
                            className="cursor-pointer transition-all duration-200"
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                      <span className="font-mono text-[11px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {activeStream?.key || 'ALL'}
                      </span>
                      <span className="text-[9px] font-mono text-[#86868B]">
                        {activeStream ? `${activeStream.done}/${activeStream.total}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 flex-1 min-w-0">
                    {analytics.projectBreakdown.map((p) => (
                      <div
                        key={p.key}
                        onMouseEnter={() => setHoverStream(p.key)}
                        onMouseLeave={() => setHoverStream(null)}
                        className={`ios-grouped flex items-center justify-between p-2.5 rounded-[12px] text-[12px] transition-all cursor-pointer ${
                          hoverStream === p.key ? 'ring-1 ring-[#007AFF]/40' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                          <span className="font-mono font-bold shrink-0" style={{ color: p.color }}>
                            {p.key}
                          </span>
                          <span className="text-[#6E6E73] dark:text-[#A1A1A6] truncate">{p.name}</span>
                        </div>
                        <div className="font-mono text-[11px] text-[#1D1D1F] dark:text-[#E5E5EA] shrink-0">
                          {p.done}/{p.total} · {formatMinutesHuman(p.loggedMinutes)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Engineer Capacity & Workload Table */}
      <div className="ios-card rounded-[26px] p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#34C759]" />
            <h2 className="font-display text-[16px] font-bold tracking-tight text-gradient-emerald">
              Engineer Capacity &amp; Sprint Load
            </h2>
          </div>

          <div className="flex items-center gap-0.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
            {(
              [
                { id: 'load', label: 'By Load %' },
                { id: 'logged', label: 'By Logged Hours' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setWorkloadSort(s.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  workloadSort === s.id
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
                    : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...analytics.workload]
            .sort((a, b) =>
              workloadSort === 'logged'
                ? b.loggedHours - a.loggedHours
                : b.assignedHours / b.capacityHours - a.assignedHours / a.capacityHours
            )
            .map((w) => {
            const utilPct = Math.min(100, Math.round((w.assignedHours / w.capacityHours) * 100));
            return (
              <div
                key={w.userId}
                className="ios-grouped p-4 rounded-[18px] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white"
                      style={{ backgroundColor: w.avatarColor }}
                    >
                      {getInitials(w.name)}
                    </div>
                    <div>
                      <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {w.name}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">{w.department}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {w.assignedPoints} pt
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    <span>Assigned: {w.assignedHours}h / {w.capacityHours}h cap</span>
                    <span>Logged: {w.loggedHours}h</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${utilPct}%` }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full ${
                        utilPct > 85 ? 'bg-[#FF9500]' : 'bg-[#007AFF]'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  <span>{w.activeTasks} active tickets</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1B8A3A] dark:text-[#30D158]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {w.completedTasks} shipped
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
