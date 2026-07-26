/**
 * React binding for the Analytics API's `event: update` SSE stream.
 *
 * The hook owns only React state; all socket lifecycle lives in streamManager so
 * reconnect/backoff behaviour is testable without rendering anything.
 */

import { useEffect, useMemo, useState } from 'react';
import { STREAM_URL } from '../config';
import type { ConnectionState, Snapshot } from '../types';
import {
  createStreamManager,
  type EventSourceFactory,
  type EventSourceLike,
} from './streamManager';

export interface UseAnalyticsStreamOptions {
  url?: string;
  factory?: EventSourceFactory;
  baseDelayMs?: number;
  maxDelayMs?: number;
  clock?: () => number;
}

export interface AnalyticsStream {
  snapshot: Snapshot | null;
  connectionState: ConnectionState;
  /** Wall-clock time the last frame arrived, so the UI can age the data. */
  lastFrameTs: number | null;
}

const defaultFactory: EventSourceFactory = (url) =>
  new EventSource(url) as unknown as EventSourceLike;

export function useAnalyticsStream(options: UseAnalyticsStreamOptions = {}): AnalyticsStream {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [lastFrameTs, setLastFrameTs] = useState<number | null>(null);

  const config = useMemo(
    () => ({
      url: options.url ?? STREAM_URL,
      factory: options.factory ?? defaultFactory,
      baseDelayMs: options.baseDelayMs,
      maxDelayMs: options.maxDelayMs,
      clock: options.clock ?? Date.now,
    }),
    [options.url, options.factory, options.baseDelayMs, options.maxDelayMs, options.clock],
  );

  useEffect(() => {
    const manager = createStreamManager({
      url: config.url,
      factory: config.factory,
      ...(config.baseDelayMs === undefined ? {} : { baseDelayMs: config.baseDelayMs }),
      ...(config.maxDelayMs === undefined ? {} : { maxDelayMs: config.maxDelayMs }),
      onSnapshot: (next) => {
        setSnapshot(next);
        setLastFrameTs(config.clock());
      },
      onState: setConnectionState,
    });
    manager.start();
    return () => manager.stop();
  }, [config]);

  return { snapshot, connectionState, lastFrameTs };
}
