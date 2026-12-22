import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Layers, Server, X } from 'lucide-react';
import { BuyerPanel } from './components/BuyerPanel';
import { DashboardOverview } from './components/DashboardOverview';
import { TelemetryPanel } from './components/TelemetryPanel';
import {
  confirmCheckout,
  createEvent,
  fetchAvailableTicketCount,
  fetchEvents,
  reserveTicket,
  resetEvent,
  syncEventRedis,
  triggerCleanup,
} from './services/reservationApi';
import type { EventSummary, SimulationStats, TelemetryLogEntry } from './types/reservation';

const MAX_LOGS = 120;

function formatTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function App() {
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number>(1);
  const [availableCount, setAvailableCount] = useState<number | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [redisLatencyMs, setRedisLatencyMs] = useState<number | null>(null);

  // Buyer checkout lock state
  const [lockedAt, setLockedAt] = useState<number | null>(null);
  const [lockedUserId, setLockedUserId] = useState<number | null>(null);
  const [isGrabbing, setIsGrabbing] = useState<boolean>(false);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  // Toast notifications
  const [toast, setToast] = useState<{
    id: number;
    type: 'success' | 'conflict' | 'soldout' | 'error';
    message: string;
  } | null>(null);

  // Stress-test simulation state
  const [burstSize, setBurstSize] = useState<number>(500);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [stats, setStats] = useState<SimulationStats>({
    locked200: 0,
    conflict409: 0,
    soldOut404: 0,
    errors: 0,
    completed: 0,
    total: 0,
    elapsedMs: 0,
  });

  // Telemetry event log
  const [logs, setLogs] = useState<TelemetryLogEntry[]>([
    {
      id: 'init-1',
      timestamp: formatTime(),
      outcome: 'SYSTEM',
      title: 'WAR ROOM',
      detail: 'Connected to Reservation Gateway (/api/events/*). Postgres is source of truth; Redis syncs post-commit.',
    },
  ]);

  // 60-second ReservationCleanUpService pulse indicator
  const [sweeperSecondsLeft, setSweeperSecondsLeft] = useState<number>(60);
  const [sweeperJustRan, setSweeperJustRan] = useState<boolean>(false);
  const prevCountRef = useRef<number | null>(null);

  const pushLog = useCallback((entry: Omit<TelemetryLogEntry, 'id' | 'timestamp'>) => {
    setLogs((prev) => [
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: formatTime(),
      },
      ...prev.slice(0, MAX_LOGS - 1),
    ]);
  }, []);

  const showToast = useCallback(
    (type: 'success' | 'conflict' | 'soldout' | 'error', message: string) => {
      const id = Date.now();
      setToast({ id, type, message });
      setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 4500);
    },
    []
  );

  // Poll Redis ticket count + full Postgres event summaries every 1s
  const pollAll = useCallback(async () => {
    const [countRes, eventList] = await Promise.all([
      fetchAvailableTicketCount(selectedEventId),
      fetchEvents(),
    ]);

    setBackendOnline(countRes.online || eventList !== null);
    setRedisLatencyMs(countRes.latencyMs);

    if (eventList) {
      setEvents(eventList);
    }

    if (countRes.count !== null) {
      if (prevCountRef.current !== null && countRes.count > prevCountRef.current) {
        const diff = countRes.count - prevCountRef.current;
        pushLog({
          outcome: 'SWEEPER',
          title: 'INVENTORY +',
          detail: `Redis inventory increased by +${diff} (now ${countRes.count}) on Event #${selectedEventId}.`,
        });
      }
      prevCountRef.current = countRes.count;
      setAvailableCount(countRes.count);
    } else {
      setAvailableCount(null);
    }
  }, [selectedEventId, pushLog]);

  useEffect(() => {
    prevCountRef.current = null;
    pollAll();
    const interval = setInterval(pollAll, 1000);
    return () => clearInterval(interval);
  }, [pollAll]);

  // 60-second sweeper pulse indicator
  useEffect(() => {
    const interval = setInterval(() => {
      setSweeperSecondsLeft((prev) => {
        if (prev <= 1) {
          setSweeperJustRan(true);
          setTimeout(() => setSweeperJustRan(false), 1800);
          pushLog({
            outcome: 'SWEEPER',
            title: '60s PULSE',
            detail: 'ReservationCleanUpService sweep window triggered (locks > 5m old).',
          });
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [pushLog]);

  // Dashboard actions
  const handleCreateEvent = async (name: string, totalTickets: number): Promise<string | null> => {
    const res = await createEvent(name, totalTickets);
    if (res.error) return res.error;
    if (res.event) {
      setSelectedEventId(res.event.id);
      setLockedAt(null);
      setLockedUserId(null);
      pushLog({
        outcome: '200_OK',
        title: 'CREATED',
        detail: `Created Event #${res.event.id} "${res.event.name}" with ${res.event.totalTickets} tickets (Redis warmed).`,
      });
      showToast('success', `Event "${res.event.name}" created with ${res.event.totalTickets} tickets!`);
      await pollAll();
    }
    return null;
  };

  const handleSyncEvent = async (eventId: number) => {
    const synced = await syncEventRedis(eventId);
    if (synced !== null) {
      pushLog({
        outcome: 'SYSTEM',
        title: 'SYNCED',
        detail: `Event #${eventId} Redis counter reconciled to Postgres value: ${synced}.`,
      });
      showToast('success', `Event #${eventId} synced: ${synced} available in Redis.`);
      await pollAll();
    }
  };

  const handleResetEvent = async (eventId: number) => {
    const updated = await resetEvent(eventId);
    if (updated) {
      if (eventId === selectedEventId) {
        setLockedAt(null);
        setLockedUserId(null);
      }
      pushLog({
        outcome: 'SYSTEM',
        title: 'RESET',
        detail: `Event #${eventId} reset: all ${updated.totalTickets} tickets set back to Available & Redis warmed.`,
      });
      showToast('success', `Event #${eventId} reset to ${updated.totalTickets} available tickets.`);
      await pollAll();
    }
  };

  const handleRunCleanup = async () => {
    const released = await triggerCleanup();
    if (released !== null) {
      setSweeperJustRan(true);
      setTimeout(() => setSweeperJustRan(false), 1800);
      setSweeperSecondsLeft(60);
      pushLog({
        outcome: 'SWEEPER',
        title: 'SWEEP RUN',
        detail: `Manual sweep completed: released ${released} expired ticket(s) and synced Redis from Postgres.`,
      });
      showToast('success', `Cleanup sweep released ${released} expired ticket(s).`);
      await pollAll();
    }
  };

  // Buyer View actions
  const handleGrabTicket = async () => {
    setIsGrabbing(true);
    const buyerId = Math.floor(10000 + Math.random() * 90000);
    const result = await reserveTicket(selectedEventId, buyerId);
    setIsGrabbing(false);

    if (result.outcome === '200_OK') {
      setLockedAt(Date.now());
      setLockedUserId(buyerId);
      pushLog({
        outcome: '200_OK',
        title: '200 OK',
        detail: `Buyer #${buyerId} locked a ticket on Event #${selectedEventId}.`,
        latencyMs: result.latencyMs,
      });
      pollAll();
    } else if (result.outcome === '409_CONFLICT') {
      showToast('conflict', '409 Conflict: Ticket just sold, please try again');
      pushLog({
        outcome: '409_CONFLICT',
        title: '409 LOCK',
        detail: `Buyer #${buyerId} lost optimistic lock race (@Version collision).`,
        latencyMs: result.latencyMs,
      });
    } else if (result.outcome === '404_SOLD_OUT') {
      showToast('soldout', '404 Not Found: No tickets available for this event.');
      pushLog({
        outcome: '404_SOLD_OUT',
        title: '404 EMPTY',
        detail: `Buyer #${buyerId} hit sold-out inventory on Event #${selectedEventId}.`,
        latencyMs: result.latencyMs,
      });
      pollAll();
    } else {
      showToast('error', `Reservation failed: ${result.message}`);
      pushLog({
        outcome: 'ERROR',
        title: 'ERROR',
        detail: `Buyer #${buyerId}: ${result.message}`,
        latencyMs: result.latencyMs,
      });
    }
  };

  const handleConfirmPurchase = async () => {
    if (!lockedUserId) return;
    setIsConfirming(true);
    const res = await confirmCheckout(selectedEventId, lockedUserId);
    setIsConfirming(false);

    if (res.ok) {
      pushLog({
        outcome: '200_OK',
        title: 'SOLD',
        detail: `Buyer #${lockedUserId} completed purchase on Event #${selectedEventId} (Locked → Sold).`,
      });
      showToast('success', `Purchase complete for Buyer #${lockedUserId}! Ticket marked Sold.`);
      setLockedAt(null);
      setLockedUserId(null);
      pollAll();
    } else {
      showToast('error', res.message);
    }
  };

  // Telemetry burst simulation
  const handleRunSimulation = async () => {
    if (isSimulating) return;
    setIsSimulating(true);

    const start = performance.now();
    setStats({
      locked200: 0,
      conflict409: 0,
      soldOut404: 0,
      errors: 0,
      completed: 0,
      total: burstSize,
      elapsedMs: 0,
    });

    pushLog({
      outcome: 'SYSTEM',
      title: 'BURST START',
      detail: `Firing ${burstSize} parallel POST /api/events/${selectedEventId}/reserve requests via Promise.all...`,
    });

    const baseUserId = Math.floor(Date.now() % 100000) * 1000;
    const requests = Array.from({ length: burstSize }, (_, idx) => {
      const userId = baseUserId + idx;
      return reserveTicket(selectedEventId, userId).then((res) => {
        setStats((prev) => ({
          ...prev,
          locked200: prev.locked200 + (res.outcome === '200_OK' ? 1 : 0),
          conflict409: prev.conflict409 + (res.outcome === '409_CONFLICT' ? 1 : 0),
          soldOut404: prev.soldOut404 + (res.outcome === '404_SOLD_OUT' ? 1 : 0),
          errors: prev.errors + (res.outcome === 'ERROR' ? 1 : 0),
          completed: prev.completed + 1,
        }));
        return res;
      });
    });

    const results = await Promise.all(requests);
    const elapsedMs = Math.round(performance.now() - start);

    const summary = results.reduce(
      (acc, r) => {
        if (r.outcome === '200_OK') acc.ok++;
        else if (r.outcome === '409_CONFLICT') acc.conflict++;
        else if (r.outcome === '404_SOLD_OUT') acc.soldOut++;
        else acc.err++;
        return acc;
      },
      { ok: 0, conflict: 0, soldOut: 0, err: 0 }
    );

    setStats((prev) => ({ ...prev, elapsedMs }));
    setIsSimulating(false);

    pushLog({
      outcome: summary.ok > 0 ? '200_OK' : summary.conflict > 0 ? '409_CONFLICT' : '404_SOLD_OUT',
      title: 'BURST DONE',
      detail: `${burstSize} requests in ${elapsedMs}ms → 200 OK: ${summary.ok} | 409 Conflict: ${summary.conflict} | 404 Sold Out: ${summary.soldOut}${summary.err ? ` | Err: ${summary.err}` : ''}`,
      latencyMs: elapsedMs,
    });

    pollAll();
  };

  const activeSummary = events.find((e) => e.id === selectedEventId) ?? null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 font-black shadow-lg shadow-emerald-500/20">
              WR
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                Flash Sale War Room
              </h1>
              <p className="text-xs text-slate-400">
                High-Concurrency Reservation Engine · End-to-End Microservice Dashboard
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-slate-300">
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              UI Gateway :3000
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-slate-300">
              <Server className="h-3.5 w-3.5 text-emerald-400" />
              Reservation API :8080
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-slate-300">
              <Database className="h-3.5 w-3.5 text-amber-400" />
              Redis + Postgres
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 flex flex-col gap-6">
        {/* Live Events Dashboard & Create Event */}
        <DashboardOverview
          events={events}
          selectedEventId={selectedEventId}
          onSelectEvent={(id) => {
            setSelectedEventId(id);
            setLockedAt(null);
            setLockedUserId(null);
          }}
          onCreateEvent={handleCreateEvent}
          onSyncEvent={handleSyncEvent}
          onResetEvent={handleResetEvent}
          onRunCleanup={handleRunCleanup}
        />

        {/* Split-Screen War Room */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 flex flex-col">
            <BuyerPanel
              eventId={selectedEventId}
              eventSummary={activeSummary}
              availableCount={availableCount}
              backendOnline={backendOnline}
              redisLatencyMs={redisLatencyMs}
              lockedAt={lockedAt}
              lockedUserId={lockedUserId}
              isGrabbing={isGrabbing}
              isConfirming={isConfirming}
              onGrabTicket={handleGrabTicket}
              onConfirmPurchase={handleConfirmPurchase}
              onResetLock={() => {
                setLockedAt(null);
                setLockedUserId(null);
              }}
            />
          </div>

          <div className="lg:col-span-7 flex flex-col">
            <TelemetryPanel
              isSimulating={isSimulating}
              burstSize={burstSize}
              onBurstSizeChange={setBurstSize}
              onRunSimulation={handleRunSimulation}
              stats={stats}
              logs={logs}
              onClearLogs={() => setLogs([])}
              sweeperSecondsLeft={sweeperSecondsLeft}
              sweeperJustRan={sweeperJustRan}
            />
          </div>
        </div>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-5 z-50 max-w-md">
          <div
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md ${
              toast.type === 'success'
                ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-100'
                : toast.type === 'conflict'
                  ? 'border-amber-500/50 bg-amber-950/90 text-amber-100'
                  : 'border-rose-500/50 bg-rose-950/90 text-rose-100'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle
                className={`h-5 w-5 shrink-0 ${
                  toast.type === 'conflict' ? 'text-amber-400' : 'text-rose-400'
                }`}
              />
            )}
            <span className="text-sm font-medium">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 rounded-lg p-1 hover:bg-white/10 transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
