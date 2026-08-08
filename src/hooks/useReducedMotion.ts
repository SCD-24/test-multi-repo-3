import { useSyncExternalStore } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function matchMediaSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function';
}

function subscribe(onStoreChange: () => void): () => void {
  if (!matchMediaSupported()) {
    return () => {};
  }
  const mql = window.matchMedia(REDUCED_MOTION_QUERY);
  mql.addEventListener('change', onStoreChange);
  return () => mql.removeEventListener('change', onStoreChange);
}

function getSnapshot(): boolean {
  if (!matchMediaSupported()) {
    return true;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

// Used for SSR/no-DOM environments; defaults to the same conservative value.
function getServerSnapshot(): boolean {
  return true;
}

/**
 * Reports whether the user prefers reduced motion, by subscribing to the
 * `(prefers-reduced-motion: reduce)` media query and staying in sync as the
 * OS-level preference changes.
 *
 * Defaulting to `true` (reduced motion) whenever `window.matchMedia` is
 * unavailable is intentional and load-bearing in two ways:
 *
 * 1. This is a live telemetry dashboard — unexpected animation is a UX
 *    regression, not a delight. If we can't confirm the user opted into
 *    motion, the safe/conservative choice is to withhold it rather than
 *    risk surprising an operator who is watching the screen for changes.
 * 2. jsdom, the environment this project's entire test suite runs under,
 *    does not implement `window.matchMedia` at all. Falling back to `true`
 *    means every existing component test keeps passing without needing to
 *    stub `matchMedia` itself.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
