import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource, fakeEventSourceFactory } from '../test-utils/fakeEventSource';
import { makeSnapshot } from '../test-utils/fixtures';
import { useAnalyticsStream } from './useAnalyticsStream';

const options = {
  url: 'http://api.test/api/stream',
  factory: fakeEventSourceFactory,
  baseDelayMs: 100,
  maxDelayMs: 1_000,
  clock: () => 12_345,
};

describe('useAnalyticsStream', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.reset();
  });
  afterEach(() => vi.useRealTimers());

  it('starts in the connecting state with no snapshot', () => {
    const { result } = renderHook(() => useAnalyticsStream(options));
    expect(result.current.connectionState).toBe('connecting');
    expect(result.current.snapshot).toBeNull();
    expect(result.current.lastFrameTs).toBeNull();
  });

  it('exposes the snapshot, live state and frame time when a frame arrives', () => {
    const { result } = renderHook(() => useAnalyticsStream(options));
    act(() => FakeEventSource.last().emitSnapshot(makeSnapshot({ stale: true })));

    expect(result.current.connectionState).toBe('live');
    expect(result.current.snapshot?.stale).toBe(true);
    expect(result.current.lastFrameTs).toBe(12_345);
  });

  it('ignores a malformed frame', () => {
    const { result } = renderHook(() => useAnalyticsStream(options));
    act(() => FakeEventSource.last().emitRaw('update', 'not json'));
    expect(result.current.snapshot).toBeNull();
  });

  it('reports disconnected on error and reconnects', () => {
    const { result } = renderHook(() => useAnalyticsStream(options));
    act(() => FakeEventSource.last().fireError());
    expect(result.current.connectionState).toBe('disconnected');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(result.current.connectionState).toBe('connecting');
  });

  it('keeps the last snapshot while disconnected', () => {
    const { result } = renderHook(() => useAnalyticsStream(options));
    act(() => FakeEventSource.last().emitSnapshot(makeSnapshot({ generatedTs: 999 })));
    act(() => FakeEventSource.last().fireError());

    expect(result.current.snapshot?.generatedTs).toBe(999);
    expect(result.current.connectionState).toBe('disconnected');
  });

  it('closes the EventSource on unmount', () => {
    const { unmount } = renderHook(() => useAnalyticsStream(options));
    const source = FakeEventSource.last();
    unmount();
    expect(source.closed).toBe(true);
  });
});
