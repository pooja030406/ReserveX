import type { EventSummary, ReservationOutcome, ReserveResponse } from '../types/reservation';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

/**
 * Parses the backend string response ("Tickets available: 42") into a signed integer.
 * Uses (-?\d+) so negative drift is never masked as a positive number.
 */
export async function fetchAvailableTicketCount(eventId: number): Promise<{
  count: number | null;
  online: boolean;
  latencyMs: number;
}> {
  const start = performance.now();
  try {
    const res = await fetch(`${API_BASE}/api/events/${eventId}/tickets/count`, {
      method: 'GET',
      headers: { Accept: 'text/plain, application/json' },
    });
    const latencyMs = Math.round(performance.now() - start);

    if (res.status === 404) {
      return { count: 0, online: true, latencyMs };
    }
    if (!res.ok) {
      return { count: null, online: false, latencyMs };
    }

    const text = await res.text();
    const match = text.match(/(-?\d+)/);
    const count = match ? parseInt(match[1], 10) : 0;
    return { count, online: true, latencyMs };
  } catch {
    const latencyMs = Math.round(performance.now() - start);
    return { count: null, online: false, latencyMs };
  }
}

export async function fetchEvents(): Promise<EventSummary[] | null> {
  try {
    const res = await fetch(`${API_BASE}/api/events`);
    if (!res.ok) return null;
    return (await res.json()) as EventSummary[];
  } catch {
    return null;
  }
}

export async function createEvent(
  name: string,
  totalTickets: number
): Promise<{ event?: EventSummary; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, totalTickets }),
    });
    const body = await res.json();
    if (!res.ok) {
      return { error: body?.error || `HTTP ${res.status}` };
    }
    return { event: body as EventSummary };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function syncEventRedis(eventId: number): Promise<number | null> {
  try {
    const res = await fetch(`${API_BASE}/api/events/${eventId}/sync`, { method: 'POST' });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.redisAvailableCount === 'number' ? data.redisAvailableCount : null;
  } catch {
    return null;
  }
}

export async function resetEvent(eventId: number): Promise<EventSummary | null> {
  try {
    const res = await fetch(`${API_BASE}/api/events/${eventId}/reset`, { method: 'POST' });
    if (!res.ok) return null;
    return (await res.json()) as EventSummary;
  } catch {
    return null;
  }
}

export async function triggerCleanup(): Promise<number | null> {
  try {
    const res = await fetch(`${API_BASE}/api/events/cleanup`, { method: 'POST' });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.releasedCount === 'number' ? data.releasedCount : 0;
  } catch {
    return null;
  }
}

export async function confirmCheckout(
  eventId: number,
  userId: number
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/events/${eventId}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    const message = await res.text();
    return { ok: res.ok, message: message || `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Network error' };
  }
}

/**
 * Sends a single reservation POST request to /api/events/{eventId}/reserve.
 */
export async function reserveTicket(eventId: number, userId: number): Promise<ReserveResponse> {
  const start = performance.now();
  try {
    const res = await fetch(`${API_BASE}/api/events/${eventId}/reserve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId }),
    });
    const latencyMs = Math.round(performance.now() - start);
    const message = await res.text();

    let outcome: ReservationOutcome;
    if (res.status === 409 || message.includes('409')) {
      outcome = '409_CONFLICT';
    } else if (res.status === 404 || message.includes('404')) {
      outcome = '404_SOLD_OUT';
    } else if (res.ok) {
      outcome = '200_OK';
    } else {
      outcome = 'ERROR';
    }

    return {
      status: outcome === '409_CONFLICT' ? 409 : outcome === '404_SOLD_OUT' ? 404 : res.status,
      outcome,
      message: message || `HTTP ${res.status}`,
      latencyMs,
      userId,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      status: 0,
      outcome: 'ERROR',
      message: err instanceof Error ? err.message : 'Network error',
      latencyMs,
      userId,
    };
  }
}
