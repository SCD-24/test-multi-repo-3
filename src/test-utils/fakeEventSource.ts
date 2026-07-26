/**
 * Fake EventSource used across the stream tests.
 *
 * A real EventSource would need a live server and real timing; this fake lets a
 * test push exact frames (including malformed ones) and simulate errors.
 */

import type { EventSourceLike } from '../hooks/streamManager';
import type { Snapshot } from '../types';

export class FakeEventSource implements EventSourceLike {
  static instances: FakeEventSource[] = [];

  readonly url: string;
  closed = false;
  onopen: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  private readonly listeners = new Map<string, ((event: MessageEvent) => void)[]>();

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  static reset(): void {
    FakeEventSource.instances = [];
  }

  static last(): FakeEventSource {
    const instance = FakeEventSource.instances.at(-1);
    if (!instance) throw new Error('No FakeEventSource has been created');
    return instance;
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void): void {
    const existing = this.listeners.get(type) ?? [];
    this.listeners.set(type, [...existing, listener]);
  }

  close(): void {
    this.closed = true;
  }

  /** Deliver a raw frame payload (use to test malformed data). */
  emitRaw(type: string, data: string): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ data } as MessageEvent);
    }
  }

  /** Deliver a well-formed `update` frame. */
  emitSnapshot(snapshot: Snapshot): void {
    this.emitRaw('update', JSON.stringify(snapshot));
  }

  fireOpen(): void {
    this.onopen?.({});
  }

  fireError(): void {
    this.onerror?.({});
  }
}

/** Factory to hand to the hook/manager under test. */
export const fakeEventSourceFactory = (url: string): EventSourceLike => new FakeEventSource(url);
