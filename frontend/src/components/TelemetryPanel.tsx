import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Flame,
  Play,
  Radio,
  ShieldAlert,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { SimulationStats, TelemetryLogEntry } from '../types/reservation';

interface TelemetryPanelProps {
  isSimulating: boolean;
  burstSize: number;
  onBurstSizeChange: (size: number) => void;
  onRunSimulation: () => void;
  stats: SimulationStats;
  logs: TelemetryLogEntry[];
  onClearLogs: () => void;
  sweeperSecondsLeft: number;
  sweeperJustRan: boolean;
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  isSimulating,
  burstSize,
  onBurstSizeChange,
  onRunSimulation,
  stats,
  logs,
  onClearLogs,
  sweeperSecondsLeft,
  sweeperJustRan,
}) => {
  const totalProcessed = stats.completed;
  const pct = (val: number) =>
    totalProcessed > 0 ? `${((val / totalProcessed) * 100).toFixed(1)}%` : '0.0%';

  const sweeperProgress = ((60 - sweeperSecondsLeft) / 60) * 100;

  return (
    <section className="flex flex-col h-full rounded-2xl border border-slate-800/80 bg-slate-900/70 backdrop-blur-xl shadow-2xl overflow-hidden">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-800/80 bg-slate-900/90">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
              Stress-Test & Telemetry Console
            </h2>
            <p className="text-xs text-slate-400">
              Browser-native <code className="text-amber-300">Promise.all</code> FlashSaleSimulator
            </p>
          </div>
        </div>

        {/* 60-Second ReservationCleanUpService Pulse Indicator */}
        <div
          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2 transition-colors duration-300 ${
            sweeperJustRan
              ? 'border-cyan-400/60 bg-cyan-500/15'
              : 'border-slate-700/80 bg-slate-950/70'
          }`}
        >
          <div className="relative flex h-3 w-3 items-center justify-center">
            <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-400 animate-pulse-ring" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
          </div>
          <div className="text-xs">
            <div className="flex items-center gap-1.5 font-medium text-slate-200">
              <Radio className="h-3 w-3 text-cyan-400" />
              <span>Cleanup Sweeper</span>
              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                {sweeperSecondsLeft}s
              </span>
            </div>
            <div className="mt-1 h-1 w-32 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-500"
                style={{ width: `${sweeperProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 flex flex-col gap-5 overflow-hidden">
        {/* Stress-Test Launch Bar */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-100">
                Concurrent Burst Generator
              </div>
              <div className="text-xs text-slate-400">
                Fires parallel <code className="text-slate-300">POST /reserve</code> requests simultaneously
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Concurrent buyers count"
              value={burstSize}
              disabled={isSimulating}
              onChange={(e) => onBurstSizeChange(Number(e.target.value))}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              <option value={100}>100 Buyers</option>
              <option value={250}>250 Buyers</option>
              <option value={500}>500 Buyers</option>
            </select>

            <button
              type="button"
              disabled={isSimulating}
              onClick={onRunSimulation}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
                isSimulating
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-wait'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:brightness-110 active:scale-[0.98] shadow-lg shadow-amber-500/20'
              }`}
            >
              {isSimulating ? (
                <>
                  <Flame className="h-4 w-4 animate-bounce" />
                  <span>Firing {burstSize} Requests...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Simulate {burstSize} Concurrent Buyers</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Animated Tally Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* 200 OK (Locked) */}
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <span>200 OK (Locked)</span>
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-black text-white tabular-nums">
              {stats.locked200}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
              <span>Won the lock</span>
              <span className="font-mono text-emerald-300">{pct(stats.locked200)}</span>
            </div>
          </div>

          {/* 409 Conflict (Collisions Blocked) */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-amber-400">
              <span>409 Conflict</span>
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-black text-white tabular-nums">
              {stats.conflict409}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
              <span>Collisions Blocked</span>
              <span className="font-mono text-amber-300">{pct(stats.conflict409)}</span>
            </div>
          </div>

          {/* 404 Not Found (Sold Out) */}
          <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-rose-400">
              <span>404 Not Found</span>
              <XCircle className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-black text-white tabular-nums">
              {stats.soldOut404}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
              <span>Sold Out</span>
              <span className="font-mono text-rose-300">{pct(stats.soldOut404)}</span>
            </div>
          </div>
        </div>

        {/* Burst Progress Bar (visible once a run has started) */}
        {stats.total > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Burst Progress:{' '}
                <strong className="text-slate-200 tabular-nums">
                  {stats.completed} / {stats.total}
                </strong>{' '}
                requests
                {stats.errors > 0 && (
                  <span className="ml-2 text-rose-400 inline-flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> {stats.errors} errors
                  </span>
                )}
              </span>
              <span className="font-mono text-slate-300">
                {stats.elapsedMs > 0 ? `${stats.elapsedMs} ms total` : 'In flight...'}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden flex">
              <div
                className="bg-emerald-500 transition-all duration-300"
                style={{ width: `${(stats.locked200 / stats.total) * 100}%` }}
              />
              <div
                className="bg-amber-500 transition-all duration-300"
                style={{ width: `${(stats.conflict409 / stats.total) * 100}%` }}
              />
              <div
                className="bg-rose-500 transition-all duration-300"
                style={{ width: `${(stats.soldOut404 / stats.total) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Scrolling Mini Event Log */}
        <div className="flex-1 min-h-[220px] flex flex-col rounded-2xl border border-slate-800 bg-slate-950/90 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 uppercase tracking-wider">
              <Terminal className="h-3.5 w-3.5 text-slate-400" />
              <span>Live Event Stream</span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400 font-mono">
                {logs.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5 font-mono text-xs war-room-scroll">
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-500 py-8">
                No telemetry events yet. Grab a ticket or launch a 500-buyer burst.
              </div>
            ) : (
              logs.map((entry) => {
                const badgeStyles: Record<TelemetryLogEntry['outcome'], string> = {
                  '200_OK': 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
                  '409_CONFLICT': 'text-amber-300 bg-amber-500/15 border-amber-500/30',
                  '404_SOLD_OUT': 'text-rose-300 bg-rose-500/15 border-rose-500/30',
                  ERROR: 'text-rose-300 bg-rose-500/20 border-rose-500/40',
                  SWEEPER: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
                  SYSTEM: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/30',
                };

                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-900/80 transition-colors"
                  >
                    <span className="text-slate-500 shrink-0">{entry.timestamp}</span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                        badgeStyles[entry.outcome]
                      }`}
                    >
                      {entry.title}
                    </span>
                    <span className="text-slate-300 break-all flex-1">{entry.detail}</span>
                    {entry.latencyMs !== undefined && (
                      <span className="text-slate-500 shrink-0">{entry.latencyMs}ms</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
