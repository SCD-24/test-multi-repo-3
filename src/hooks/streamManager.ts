/**
 * Transport-level SSE lifecycle, kept out of React.
 *
 * Reconnect timing, backoff and frame parsing have nothing to do with rendering,
 * and testing them through a component would mean fighting act() for every timer
 * tick. The hook below is a thin binding onto this manager.
 */

import type { ConnectionState, Snapshot } from '../types';

/** The slice of EventSource we depend on, so tests can supply a fake. */
export interface EventSourceLike {
  addEventListener(type: string, listener: (event: MessageEvent) => void): void;
  close(): void;
  onopen: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export const UPDATE_EVENT = 'update';
export const DEFAULT_BASE_DELAY_MS = 500;
export const DEFAULT_MAX_DELAY_MS = 10_000;

export interface StreamManagerConfig {
  url: string;
  factory: EventSourceFactory;
  baseDelayMs?: number;
  maxDelayMs?: number;
  onSnapshot: (snapshot: Snapshot) => void;
  onState: (state: ConnectionState) => void;
}

export interface StreamManager {
  start(): void;
  stop(): void;
}

/** Parse a frame payload, tolerating junk: one bad frame must not kill the stream. */
export function parseSnapshot(data: unknown): Snapshot | null {
  if (typeof data !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(data);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Snapshot;
  } catch {
    return null;
  }
}

export function createStreamManager(config: StreamManagerConfig): StreamManager {
  const baseDelay = config.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const maxDelay = config.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  let source: EventSourceLike | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let stopped = false;

  function handleMessage(event: MessageEvent): void {
    const snapshot = parseSnapshot(event.data);
    if (!snapshot) return;
    attempts = 0;
    config.onState('live');
    config.onSnapshot(snapshot);
  }

  function scheduleReconnect(): void {
    const delay = Math.min(maxDelay, baseDelay * 2 ** attempts);
    attempts += 1;
    timer = setTimeout(connect, delay);
  }

  function handleError(): void {
    if (stopped) return;
    source?.close();
    source = undefined;
    config.onState('disconnected');
    scheduleReconnect();
  }

  function connect(): void {
    if (stopped) return;
    config.onState('connecting');
    const next = config.factory(config.url);
    next.addEventListener(UPDATE_EVENT, handleMessage);
    next.onopen = () => config.onState('live');
    next.onerror = handleError;
    source = next;
  }

  return {
    start: connect,
    stop() {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      source?.close();
      source = undefined;
    },
  };
}
