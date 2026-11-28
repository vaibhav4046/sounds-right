import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoyaleView } from '../../core/royale';
import type { PipLook } from '../../core/avatar';

export interface Seat {
  code: string;
  playerId: string;
  token: string;
}

const SEAT_KEY = 'sr:seat';
const POLL_MS = 1500;

export class RoyaleError extends Error {}

const RETRY_DELAYS = [400, 1200];

async function fetchWithRetry(url: string, init: RequestInit, retries: number): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, init);
      if (response.status < 500 || attempt >= retries) return response;
    } catch (problem) {
      if (attempt >= retries) throw problem;
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[attempt] ?? 1500));
  }
}

/**
 * True when `code` is an open AI vs Humans room. Room codes look just like class and shared-round
 * codes, so the other code boxes ask before treating one as theirs. Any doubt (offline, slow
 * server, error) answers false, so Class mode still works without internet.
 */
export async function isRoomCode(code: string, waitMs = 2500): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), waitMs);
  try {
    const response = await fetch(`/api/royale?code=${encodeURIComponent(code)}`, {
      signal: controller.signal,
    });
    const json = (await response.json().catch(() => ({}))) as { room?: { code?: unknown } };
    return response.ok && json.room?.code === code;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function warmUp() {
  void fetch('/api/royale?code=WAKE').catch(() => undefined);
}

interface CallOptions {
  since?: number;
  token?: string;
}

async function call<T>(body?: unknown, code?: string, options: CallOptions = {}): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new RoyaleError(
      'You are offline. Story, Daily and Class modes still work without internet.',
    );
  }
  const since = options.since ?? -1;
  const query = `code=${encodeURIComponent(code ?? '')}${since >= 0 ? `&since=${since}` : ''}`;
  const response = await fetchWithRetry(
    body ? '/api/royale' : `/api/royale?${query}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
    body ? 0 : RETRY_DELAYS.length,
  ).catch(() => {
    throw new RoyaleError('Could not reach the game server. Check the Wi-Fi and try again.');
  });
  const json = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new RoyaleError(json.error ?? 'Could not reach the game server.');
  return json;
}

export function loadSeat(): Seat | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SEAT_KEY) ?? 'null') as Seat | null;
    return raw && typeof raw.code === 'string' && typeof raw.token === 'string' ? raw : null;
  } catch {
    return null;
  }
}

function saveSeat(seat: Seat | null) {
  try {
    if (seat) sessionStorage.setItem(SEAT_KEY, JSON.stringify(seat));
    else sessionStorage.removeItem(SEAT_KEY);
  } catch {
    return;
  }
}

type Joined = Seat & { room: RoyaleView };

export async function hostRoom(look: PipLook, roundCount: number): Promise<Joined> {
  const joined = await call<Joined>({ action: 'create', look, roundCount });
  saveSeat({ code: joined.code, playerId: joined.playerId, token: joined.token });
  return joined;
}

export async function joinRoom(code: string, look: PipLook): Promise<Joined> {
  const joined = await call<Joined>({ action: 'join', code, look });
  saveSeat({ code: joined.code, playerId: joined.playerId, token: joined.token });
  return joined;
}

export type Move =
  | { type: 'start' | 'next' | 'leave' }
  | { type: 'bots'; count: number }
  | { type: 'article'; picks: Record<string, string> }
  | { type: 'verdict'; checked: string[]; decision: 'share' | 'hold' | 'ask' };

export function useRoyaleRoom(seat: Seat | null, initial: RoyaleView | null) {
  const [room, setRoom] = useState<RoyaleView | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const versionRef = useRef(-1);

  const refresh = useCallback(async () => {
    if (!seat) return;
    try {
      // Send the version we already hold; the server answers { unchanged: true } when nothing
      // moved, so an idle poll is ~50 bytes instead of the whole room (18 KB at 100 players).
      const { room: next, version } = await call<{ room?: RoyaleView; version: number }>(
        undefined,
        seat.code,
        { since: versionRef.current, token: seat.token },
      );
      if (version >= versionRef.current) {
        versionRef.current = version;
        if (next) setRoom(next);
      }
      setError(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Connection lost');
    }
  }, [seat]);

  useEffect(() => {
    if (!seat) return;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [seat, refresh]);

  const send = useCallback(
    async (move: Move) => {
      if (!seat) return;
      try {
        const { room: next } = await call<{ room: RoyaleView }>(
          {
            action: 'act',
            code: seat.code,
            playerId: seat.playerId,
            move,
          },
          undefined,
          { token: seat.token },
        );
        setRoom(next);
        if (move.type === 'leave') saveSeat(null);
        void refresh();
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : 'That move did not go through');
      }
    },
    [seat, refresh],
  );

  return { room, error, send, refresh };
}

export function forgetSeat() {
  saveSeat(null);
}
