import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource, fakeEventSourceFactory } from '../test-utils/fakeEventSource';
import { makeSnapshot } from '../test-utils/fixtures';
import type { ConnectionState, Snapshot } from '../types';
import { createStreamManager, parseSnapshot } from './streamManager';

function buildManager(overrides: { baseDelayMs?: number; maxDelayMs?: number } = {}) {
  const snapshots: Snapshot[] = [];
  const states: ConnectionState[] = [];
  const manager = createStreamManager({
    url: 'http://api.test/api/stream',
    factory: fakeEventSourceFactory,
    baseDelayMs: overrides.baseDelayMs ?? 500,
    maxDelayMs: overrides.maxDelayMs ?? 10_000,
    onSnapshot: (snapshot) => snapshots.push(snapshot),
    onState: (state) => states.push(state),
  });
  return { manager, snapshots, states };
}

describe('parseSnapshot', () => {
  it('parses a JSON object payload', () => {
    expect(parseSnapshot('{"stale":true}')).toEqual({ stale: true });
  });

  it.each([['not json'], ['null'], ['"a string"'], ['3']])('rejects %s', (data) => {
    expect(parseSnapshot(data)).toBeNull();
  });

  it('rejects non-string data', () => {
    expect(parseSnapshot(undefined)).toBeNull();
  });
});

describe('createStreamManager', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.reset();
  });
  afterEach(() => vi.useRealTimers());

  it('connects to the configured url and reports connecting', () => {
    const { manager, states } = buildManager();
    manager.start();
    expect(FakeEventSource.last().url).toBe('http://api.test/api/stream');
    expect(states).toEqual(['connecting']);
    manager.stop();
  });

  it('goes live on open and delivers parsed snapshots', () => {
    const { manager, snapshots, states } = buildManager();
    manager.start();
    FakeEventSource.last().fireOpen();
    FakeEventSource.last().emitSnapshot(makeSnapshot({ stale: true }));

    expect(states).toEqual(['connecting', 'live', 'live']);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]!.stale).toBe(true);
    manager.stop();
  });

  it('ignores malformed frames without dropping the connection', () => {
    const { manager, snapshots } = buildManager();
    manager.start();
    FakeEventSource.last().emitRaw('update', '{ broken');
    expect(snapshots).toHaveLength(0);
    expect(FakeEventSource.last().closed).toBe(false);
    manager.stop();
  });

  it('marks disconnected on error and reconnects after the base delay', () => {
    const { manager, states } = buildManager({ baseDelayMs: 500 });
    manager.start();
    const first = FakeEventSource.last();
    first.fireError();

    expect(first.closed).toBe(true);
    expect(states).toEqual(['connecting', 'disconnected']);
    expect(FakeEventSource.instances).toHaveLength(1);

    vi.advanceTimersByTime(500);
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(states.at(-1)).toBe('connecting');
    manager.stop();
  });

  it('backs off exponentially and caps the delay', () => {
    const { manager } = buildManager({ baseDelayMs: 100, maxDelayMs: 300 });
    manager.start();

    FakeEventSource.last().fireError();
    vi.advanceTimersByTime(100);
    expect(FakeEventSource.instances).toHaveLength(2);

    FakeEventSource.last().fireError();
    vi.advanceTimersByTime(199);
    expect(FakeEventSource.instances).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeEventSource.instances).toHaveLength(3);

    FakeEventSource.last().fireError();
    vi.advanceTimersByTime(300); // capped at maxDelayMs, not 400
    expect(FakeEventSource.instances).toHaveLength(4);
    manager.stop();
  });

  it('resets the backoff once a frame arrives', () => {
    const { manager } = buildManager({ baseDelayMs: 100, maxDelayMs: 5_000 });
    manager.start();
    FakeEventSource.last().fireError();
    vi.advanceTimersByTime(100);

    FakeEventSource.last().emitSnapshot(makeSnapshot());
    FakeEventSource.last().fireError();
    vi.advanceTimersByTime(100);

    expect(FakeEventSource.instances).toHaveLength(3);
    manager.stop();
  });

  it('stops reconnecting and closes the socket once stopped', () => {
    const { manager, states } = buildManager({ baseDelayMs: 100 });
    manager.start();
    const source = FakeEventSource.last();

    manager.stop();
    expect(source.closed).toBe(true);

    source.fireError();
    vi.advanceTimersByTime(10_000);
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(states).toEqual(['connecting']);
  });
});
