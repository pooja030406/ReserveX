import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Flame,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Zap,
} from 'lucide-react';
import type { EventSummary } from '../types/reservation';

interface BuyerPanelProps {
  eventId: number;
  eventSummary: EventSummary | null;
  availableCount: number | null;
  backendOnline: boolean;
  redisLatencyMs: number | null;
  lockedAt: number | null;
  lockedUserId: number | null;
  isGrabbing: boolean;
  isConfirming: boolean;
  onGrabTicket: () => void;
  onConfirmPurchase: () => void;
  onResetLock: () => void;
}

const LOCK_DURATION_MS = 5 * 60 * 1000;

export const BuyerPanel: React.FC<BuyerPanelProps> = ({
  eventId,
  eventSummary,
  availableCount,
  backendOnline,
  redisLatencyMs,
  lockedAt,
  lockedUserId,
  isGrabbing,
  isConfirming,
  onGrabTicket,
  onConfirmPurchase,
  onResetLock,
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    if (!lockedAt) {
      setRemainingMs(0);
      return;
    }

    const updateTimer = () => {
      const elapsed = Date.now() - lockedAt;
      setRemainingMs(Math.max(0, LOCK_DURATION_MS - elapsed));
    };

    updateTimer();
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [lockedAt]);

  const minutes = Math.floor(remainingMs / 60000);
  const seconds = Math.floor((remainingMs % 60000) / 1000);
  const formattedCountdown = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const progressPct = lockedAt ? Math.max(0, Math.min(100, (remainingMs / LOCK_DURATION_MS) * 100)) : 0;

  const isSoldOut = availableCount !== null && availableCount <= 0;
  const isLowStock = availableCount !== null && availableCount > 0 && availableCount <= 10;

  const total = eventSummary?.totalTickets || 0;
  const availPct = total > 0 ? ((eventSummary?.availableCount ?? 0) / total) * 100 : 0;
  const lockedPct = total > 0 ? ((eventSummary?.lockedCount ?? 0) / total) * 100 : 0;
  const soldPct = total > 0 ? ((eventSummary?.soldCount ?? 0) / total) * 100 : 0;

  return (
    <section className="flex flex-col h-full rounded-2xl border border-slate-800/80 bg-slate-900/70 backdrop-blur-xl shadow-2xl overflow-hidden">
      {/* Panel Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-slate-900/90">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
            <Ticket className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
              Buyer View
            </h2>
            <p className="text-xs text-slate-400">Live Checkout Experience</p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
            backendOnline
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
              : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              backendOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
            }`}
          />
          {backendOnline ? `Redis Live${redisLatencyMs !== null ? ` · ${redisLatencyMs}ms` : ''}` : 'API Offline'}
        </span>
      </div>

      {/* Drop Card Body */}
      <div className="flex-1 p-6 flex flex-col justify-between gap-5">
        {/* Event Hero Card */}
        <div className="relative rounded-2xl border border-slate-700/60 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 p-5 overflow-hidden shadow-inner">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                <Flame className="h-3 w-3" />
                Event #{eventId}
              </span>
              <h3 className="text-2xl font-bold tracking-tight text-white">
                {eventSummary?.name ?? `Event #${eventId}`}
              </h3>
              <p className="text-xs text-slate-400 inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Postgres Source of Truth + Optimistic Locking (@Version)
              </p>
            </div>
          </div>

          {/* Live Ticket Breakdown Bar */}
          {eventSummary && (
            <div className="relative mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="text-emerald-400">Available: {eventSummary.availableCount}</span>
                <span className="text-amber-400">Locked: {eventSummary.lockedCount}</span>
                <span className="text-indigo-400">Sold: {eventSummary.soldCount}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden flex">
                <div className="bg-emerald-500 transition-all duration-300" style={{ width: `${availPct}%` }} />
                <div className="bg-amber-500 transition-all duration-300" style={{ width: `${lockedPct}%` }} />
                <div className="bg-indigo-500 transition-all duration-300" style={{ width: `${soldPct}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Giant Live Redis Counter */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-6 text-center relative overflow-hidden">
          <div className="flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-widest text-slate-400 mb-2">
            <span>Redis Live Inventory</span>
            <code className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[11px] text-indigo-300 font-mono">
              GET /api/events/{eventId}/tickets/count
            </code>
          </div>

          <div
            className={`text-6xl sm:text-7xl font-black tracking-tight tabular-nums transition-colors duration-300 ${
              !backendOnline || availableCount === null
                ? 'text-slate-600'
                : isSoldOut
                  ? 'text-rose-500'
                  : isLowStock
                    ? 'text-amber-400'
                    : 'text-emerald-400'
            }`}
          >
            {availableCount !== null ? availableCount : '--'}
          </div>

          <p className="mt-2 text-xs text-slate-400">
            {!backendOnline
              ? 'Waiting for Reservation Service on /api...'
              : isSoldOut
                ? 'Sold Out — Reset the event or wait for expired locks to sweep'
                : isLowStock
                  ? 'High demand! Only a few tickets remaining'
                  : 'Tickets available for immediate atomic lock'}
          </p>
        </div>

        {/* Action Area: Grab Ticket OR 5-Min Checkout Countdown */}
        {lockedAt !== null ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/25 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-emerald-300">
                      Ticket Locked (200 OK)
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  </div>
                  <p className="text-xs text-slate-400">
                    Buyer #{lockedUserId} · Synced to <code className="text-emerald-300">lockedAt</code>
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="flex items-center gap-1.5 text-2xl font-mono font-bold text-white tabular-nums">
                  <Clock className="h-4 w-4 text-emerald-400" />
                  {remainingMs > 0 ? formattedCountdown : 'EXPIRED'}
                </div>
                <span className="text-[11px] text-slate-400">5-min checkout window</span>
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 rounded-full ${
                  remainingMs < 60000 ? 'bg-amber-400' : 'bg-emerald-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={isConfirming || remainingMs <= 0}
                onClick={onConfirmPurchase}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-4 py-2.5 text-sm font-bold text-white transition disabled:opacity-50 cursor-pointer"
              >
                {isConfirming ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                Complete Purchase (Sold)
              </button>

              <button
                type="button"
                onClick={onResetLock}
                className="inline-flex items-center gap-1.5 shrink-0 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                New Buyer
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={!backendOnline || isGrabbing || isSoldOut}
            onClick={onGrabTicket}
            className={`group relative w-full rounded-2xl py-4 px-6 font-bold text-lg tracking-wide transition-all duration-200 flex items-center justify-center gap-3 shadow-lg cursor-pointer ${
              !backendOnline || isSoldOut
                ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed shadow-none'
                : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 active:scale-[0.99] shadow-emerald-500/20'
            }`}
          >
            {isGrabbing ? (
              <>
                <RefreshCw className="h-5 w-5 animate-spin" />
                <span>Locking Ticket in PostgreSQL...</span>
              </>
            ) : isSoldOut ? (
              <span>Sold Out (404)</span>
            ) : (
              <>
                <Zap className="h-5 w-5 fill-current" />
                <span>Grab Ticket</span>
                <Sparkles className="h-4 w-4 opacity-75 group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </button>
        )}
      </div>
    </section>
  );
};
