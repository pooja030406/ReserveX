import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Ticket,
  X,
} from 'lucide-react';
import type { EventSummary } from '../types/reservation';

interface DashboardOverviewProps {
  events: EventSummary[];
  selectedEventId: number;
  onSelectEvent: (eventId: number) => void;
  onCreateEvent: (name: string, totalTickets: number) => Promise<string | null>;
  onSyncEvent: (eventId: number) => void;
  onResetEvent: (eventId: number) => void;
  onRunCleanup: () => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  events,
  selectedEventId,
  onSelectEvent,
  onCreateEvent,
  onSyncEvent,
  onResetEvent,
  onRunCleanup,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [totalTickets, setTotalTickets] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const totalAll = events.reduce((sum, e) => sum + e.totalTickets, 0);
  const totalAvailable = events.reduce((sum, e) => sum + e.availableCount, 0);
  const totalLocked = events.reduce((sum, e) => sum + e.lockedCount, 0);
  const totalSold = events.reduce((sum, e) => sum + e.soldCount, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = parseInt(totalTickets, 10);
    if (!name.trim()) {
      setFormError('Please enter an event name.');
      return;
    }
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5000) {
      setFormError('Total tickets must be between 1 and 5000.');
      return;
    }

    setSubmitting(true);
    const err = await onCreateEvent(name.trim(), parsed);
    setSubmitting(false);

    if (err) {
      setFormError(err);
    } else {
      setName('');
      setTotalTickets('50');
      setShowCreate(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800/80 bg-slate-900/70 backdrop-blur-xl shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-800/80 bg-slate-900/90">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
            <Ticket className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
              Live Events & Sales Dashboard
            </h2>
            <p className="text-xs text-slate-400">
              Postgres (Source of Truth) vs Redis Cache · Real-time Inventory Monitor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRunCleanup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 transition cursor-pointer"
          >
            <Radio className="h-3.5 w-3.5" />
            Run Sweeper
          </button>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCreate((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
          >
            {showCreate ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showCreate ? 'Close' : 'Add Event'}
          </button>
        </div>
      </div>

      {/* Global Totals Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80 border-b border-slate-800/80 bg-slate-950/50 text-center">
        <div className="py-3 px-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Total Capacity</div>
          <div className="text-xl font-black text-white tabular-nums">{totalAll}</div>
        </div>
        <div className="py-3 px-4">
          <div className="text-[11px] uppercase tracking-wider text-emerald-400">Available</div>
          <div className="text-xl font-black text-emerald-400 tabular-nums">{totalAvailable}</div>
        </div>
        <div className="py-3 px-4">
          <div className="text-[11px] uppercase tracking-wider text-amber-400">Locked</div>
          <div className="text-xl font-black text-amber-400 tabular-nums">{totalLocked}</div>
        </div>
        <div className="py-3 px-4">
          <div className="text-[11px] uppercase tracking-wider text-indigo-400">Sold</div>
          <div className="text-xl font-black text-indigo-400 tabular-nums">{totalSold}</div>
        </div>
      </div>

      {/* Create Event Inline Form */}
      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="px-6 py-4 bg-slate-950/90 border-b border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Event Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. COACHELLA VIP 2027"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>

          <div className="w-full sm:w-40">
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Total Tickets
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={totalTickets}
              onChange={(e) => setTotalTickets(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2 text-sm font-bold text-slate-950 hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
          >
            {submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create & Warm Redis
          </button>

          {formError && (
            <p className="text-xs text-rose-400 sm:self-center">{formError}</p>
          )}
        </form>
      )}

      {/* Events Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-900/60 text-slate-400 uppercase tracking-wider border-b border-slate-800/80">
            <tr>
              <th className="py-3 px-4">Event</th>
              <th className="py-3 px-3 text-right">DB Avail</th>
              <th className="py-3 px-3 text-right">Locked</th>
              <th className="py-3 px-3 text-right">Sold</th>
              <th className="py-3 px-3 text-right">Redis</th>
              <th className="py-3 px-3 text-center">Sync</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {events.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No events found in database. Click &ldquo;Add Event&rdquo; to create your first drop.
                </td>
              </tr>
            ) : (
              events.map((ev) => {
                const isSelected = ev.id === selectedEventId;
                return (
                  <tr
                    key={ev.id}
                    onClick={() => onSelectEvent(ev.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-950/35 hover:bg-indigo-950/50'
                        : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isSelected ? 'bg-emerald-400' : 'bg-slate-600'
                          }`}
                        />
                        <div>
                          <div className="font-semibold text-white">{ev.name}</div>
                          <div className="text-[11px] text-slate-500">
                            ID #{ev.id} · {ev.totalTickets} total
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                      {ev.availableCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-amber-400 tabular-nums">
                      {ev.lockedCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-indigo-400 tabular-nums">
                      {ev.soldCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-200 tabular-nums">
                      {ev.redisAvailableCount}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {ev.inSync ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          IN SYNC
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          DRIFT
                        </span>
                      )}
                    </td>
                    <td
                      className="py-3 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSyncEvent(ev.id)}
                          title="Sync Redis count from Postgres"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Sync
                        </button>
                        <button
                          type="button"
                          onClick={() => onResetEvent(ev.id)}
                          title="Reset all tickets back to Available"
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 transition cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
