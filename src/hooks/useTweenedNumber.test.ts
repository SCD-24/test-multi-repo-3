import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTweenedNumber } from './useTweenedNumber';

type FrameCallback = (time: number) => void;

function installRafStub() {
  let nextId = 1;
  const callbacks = new Map<number, FrameCallback>();
  const raf = vi.fn((cb: FrameCallback) => {
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  });
  const caf = vi.fn((id: number) => {
    callbacks.delete(id);
  });
  window.requestAnimationFrame = raf as unknown as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = caf as unknown as typeof window.cancelAnimationFrame;
  return {
    raf,
    caf,
    // Invokes every currently-scheduled callback with the given timestamp.
    flush(time: number) {
      const pending = Array.from(callbacks.values());
      callbacks.clear();
      for (const cb of pending) {
        cb(time);
      }
    },
    pendingCount() {
      return callbacks.size;
    },
  };
}

function stubMatchMedia(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
}

describe('useTweenedNumber', () => {
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCaf = window.cancelAnimationFrame;

  beforeEach(() => {
    // @ts-expect-error - simulating jsdom's default lack of matchMedia support
    delete window.matchMedia;
  });

  afterEach(() => {
    if (originalMatchMedia === undefined) {
      // @ts-expect-error - restoring the jsdom-default absence of matchMedia
      delete window.matchMedia;
    } else {
      window.matchMedia = originalMatchMedia;
    }
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCaf;
  });

  describe('reduced motion', () => {
    it('returns target immediately and schedules no animation frames when matchMedia is unavailable', () => {
      const rafStub = installRafStub();
      const { result } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: 42 },
      });

      expect(result.current).toBe(42);
      expect(rafStub.raf).not.toHaveBeenCalled();
    });

    it('returns target immediately when matchMedia reports a reduced-motion preference', () => {
      stubMatchMedia(true);
      const rafStub = installRafStub();
      const { result, rerender } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: 10 },
      });

      rerender({ target: 25 });

      expect(result.current).toBe(25);
      expect(rafStub.raf).not.toHaveBeenCalled();
    });
  });

  describe('motion enabled', () => {
    beforeEach(() => {
      stubMatchMedia(false);
    });

    it('tweens toward the target and settles exactly on it', () => {
      const rafStub = installRafStub();
      const { result, rerender } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: 0 },
      });

      expect(result.current).toBe(0);

      act(() => {
        rerender({ target: 100 });
      });
      act(() => {
        rafStub.flush(0); // establishes the tween's start time baseline
      });
      act(() => {
        rafStub.flush(100); // 100ms elapsed of a 200ms duration
      });

      expect(result.current).toBeGreaterThan(0);
      expect(result.current).toBeLessThan(100);

      act(() => {
        rafStub.flush(250); // exceeds durationMs
      });

      expect(result.current).toBe(100);
      expect(rafStub.pendingCount()).toBe(0);
    });

    it('cancels an in-flight tween and retargets when target changes mid-flight', () => {
      const rafStub = installRafStub();
      const { result, rerender } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: 0 },
      });

      act(() => {
        rerender({ target: 100 });
      });
      act(() => {
        rafStub.flush(0);
      });
      act(() => {
        rafStub.flush(100);
      });

      const midValue = result.current;
      expect(midValue).toBeGreaterThan(0);
      expect(midValue).toBeLessThan(100);

      act(() => {
        rerender({ target: 50 });
      });

      expect(rafStub.caf).toHaveBeenCalled();

      act(() => {
        rafStub.flush(0);
      });
      act(() => {
        rafStub.flush(250);
      });

      expect(result.current).toBe(50);
    });

    it('cancels the pending animation frame on unmount and applies no further updates', () => {
      const rafStub = installRafStub();
      const { rerender, unmount } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: 0 },
      });

      act(() => {
        rerender({ target: 100 });
      });

      expect(rafStub.pendingCount()).toBe(1);

      unmount();

      expect(rafStub.caf).toHaveBeenCalled();
      expect(rafStub.pendingCount()).toBe(0);
      expect(() => rafStub.flush(1000)).not.toThrow();
    });
  });

  describe('non-finite targets', () => {
    it('returns NaN unchanged with no scheduling', () => {
      stubMatchMedia(false);
      const rafStub = installRafStub();
      const { result } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: NaN },
      });

      expect(Number.isNaN(result.current)).toBe(true);
      expect(rafStub.raf).not.toHaveBeenCalled();
    });

    it('returns Infinity unchanged with no scheduling', () => {
      stubMatchMedia(false);
      const rafStub = installRafStub();
      const { result } = renderHook(({ target }) => useTweenedNumber(target), {
        initialProps: { target: Infinity },
      });

      expect(result.current).toBe(Infinity);
      expect(rafStub.raf).not.toHaveBeenCalled();
    });
  });
});
