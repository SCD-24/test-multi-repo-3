import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePresence } from './usePresence';

describe('usePresence', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalMatchMedia === undefined) {
      // @ts-expect-error - restoring the jsdom-default absence of matchMedia
      delete window.matchMedia;
    } else {
      window.matchMedia = originalMatchMedia;
    }
  });

  function stubMotionEnabled(): void {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  }

  function stubReducedMotion(): void {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  }

  describe('with motion enabled', () => {
    beforeEach(() => {
      stubMotionEnabled();
    });

    it('mounts synchronously (mounted: true) the same render visible flips true', () => {
      const { result, rerender } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: false },
      });

      expect(result.current.mounted).toBe(false);

      act(() => {
        rerender({ visible: true });
      });

      expect(result.current.mounted).toBe(true);
      expect(result.current.state).toBe('entering');
    });

    it('transitions from entering to entered after the next tick', () => {
      const { result, rerender } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: false },
      });

      act(() => {
        rerender({ visible: true });
      });
      expect(result.current.state).toBe('entering');

      act(() => {
        vi.advanceTimersByTime(0);
      });

      expect(result.current.mounted).toBe(true);
      expect(result.current.state).toBe('entered');
    });

    it('stays mounted with state "exiting" when visible flips false, then unmounts after durationMs', () => {
      const { result, rerender } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: true },
      });

      act(() => {
        rerender({ visible: false });
      });

      expect(result.current.mounted).toBe(true);
      expect(result.current.state).toBe('exiting');

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current.mounted).toBe(false);
    });

    it('cancels a pending unmount when re-shown during the exit window', () => {
      const { result, rerender } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: true },
      });

      act(() => {
        rerender({ visible: false });
      });
      expect(result.current.state).toBe('exiting');

      act(() => {
        vi.advanceTimersByTime(100); // still within the 200ms exit window
      });
      expect(result.current.mounted).toBe(true);

      act(() => {
        rerender({ visible: true });
      });
      expect(result.current.mounted).toBe(true);

      // Advance well past the original durationMs; the stale unmount timer
      // must not fire.
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(result.current.mounted).toBe(true);
    });

    it('does not leak the exit timer or warn after the consumer unmounts mid-exit', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { result, rerender, unmount } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: true },
      });

      act(() => {
        rerender({ visible: false });
      });
      expect(result.current.state).toBe('exiting');

      unmount();

      expect(() => {
        act(() => {
          vi.advanceTimersByTime(200);
        });
      }).not.toThrow();

      expect(errorSpy).not.toHaveBeenCalled();

      errorSpy.mockRestore();
    });
  });

  describe('with reduced motion', () => {
    it('mounts immediately with state "entered" when matchMedia is stubbed to prefer reduced motion', () => {
      stubReducedMotion();

      const { result, rerender } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: false },
      });

      act(() => {
        rerender({ visible: true });
      });

      expect(result.current.mounted).toBe(true);
      expect(result.current.state).toBe('entered');
    });

    it('unmounts immediately with no exiting phase when matchMedia is unavailable (jsdom default)', () => {
      // @ts-expect-error - simulating jsdom's lack of matchMedia support
      delete window.matchMedia;

      const { result, rerender } = renderHook(({ visible }) => usePresence(visible, 200), {
        initialProps: { visible: true },
      });

      act(() => {
        rerender({ visible: false });
      });

      // No exiting phase, and no timer needed to reach the unmounted state.
      act(() => {
        vi.advanceTimersByTime(0);
      });

      expect(result.current.mounted).toBe(false);
    });
  });
});
