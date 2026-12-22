export type ReservationOutcome = '200_OK' | '409_CONFLICT' | '404_SOLD_OUT' | 'ERROR';

export interface ReserveResponse {
  status: number;
  outcome: ReservationOutcome;
  message: string;
  latencyMs: number;
  userId: number;
}

export interface TelemetryLogEntry {
  id: string;
  timestamp: string;
  outcome: ReservationOutcome | 'SWEEPER' | 'SYSTEM';
  title: string;
  detail: string;
  latencyMs?: number;
}

export interface SimulationStats {
  locked200: number;
  conflict409: number;
  soldOut404: number;
  errors: number;
  completed: number;
  total: number;
  elapsedMs: number;
}

export interface EventSummary {
  id: number;
  name: string;
  totalTickets: number;
  availableCount: number;
  lockedCount: number;
  soldCount: number;
  redisAvailableCount: number;
  inSync: boolean;
}
