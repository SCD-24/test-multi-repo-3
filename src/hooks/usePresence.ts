import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

type PresenceState = 'entering' | 'entered' | 'exiting';

interface Presence {
  mounted: boolean;
  state: PresenceState;
}

/**
 * Drives mount/unmount timing for a transient, alert-like UI element (e.g. a
 * `role="alert"` banner) that must never be delayed on entry but may animate
 * out gracefully on exit.
 *
 * `mounted` flips to `true` synchronously, on the same render, the instant
 * `visible` becomes `true` - achieved by adjusting state during rendering
 * rather than waiting for an effect. Unmounting on `visible -> false` is
 * deferred by `durationMs` (via a cancellable `setTimeout`) to allow an exit
 * animation, unless the user prefers reduced motion, in which case both
 * mounting and unmounting are immediate and there is no 'entering'/'exiting'
 * phase.
 */
export function usePresence(visible: boolean, durationMs = 200): Presence {
  const reducedMotion = useReducedMotion();

  const [mounted, setMounted] = useState(visible);
  const [state, setState] = useState<PresenceState>('entered');

  const prevVisibleRef = useRef(visible);

  // Adjust state during rendering: react synchronously to a change in the
  // `visible` prop so `mounted` is already correct by the time this render
  // returns, without waiting for an effect to run after commit.
  if (prevVisibleRef.current !== visible) {
    prevVisibleRef.current = visible;
    if (visible) {
      setMounted(true);
      setState(reducedMotion ? 'entered' : 'entering');
    } else if (reducedMotion) {
      setMounted(false);
      setState('entered');
    } else {
      setState('exiting');
    }
  }

  useEffect(() => {
    if (reducedMotion) {
      return undefined;
    }
    if (state === 'entering') {
      const id = setTimeout(() => setState('entered'), 0);
      return () => clearTimeout(id);
    }
    if (state === 'exiting') {
      const id = setTimeout(() => setMounted(false), durationMs);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [state, reducedMotion, durationMs]);

  return { mounted, state };
}
