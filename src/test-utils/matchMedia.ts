/**
 * Test helper for stubbing `window.matchMedia`.
 *
 * jsdom does not implement `matchMedia`, so any test exercising OS
 * light/dark-preference detection must install a stub itself. A stub left in
 * place after a test finishes leaks into every other test in the same file,
 * making later tests pass or fail depending on run order — so every helper
 * here returns a restore function, and callers MUST invoke it (typically in
 * `afterEach`) to put the environment back exactly as it was.
 */

type MatchMediaQuery = { prefersLight: boolean };

function matchesQuery(query: string, prefersLight: boolean): boolean {
  if (query.includes('prefers-color-scheme: light')) return prefersLight;
  if (query.includes('prefers-color-scheme: dark')) return !prefersLight;
  return false;
}

function makeMediaQueryList(query: string, prefersLight: boolean): MediaQueryList {
  return {
    matches: matchesQuery(query, prefersLight),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

/**
 * Installs a `window.matchMedia` stub that resolves the OS preference to
 * `prefersLight`. Returns a restore function that puts back whatever
 * descriptor `window.matchMedia` had before (or removes it again, if jsdom
 * had none) — call it in `afterEach`.
 */
export function stubMatchMedia(query: MatchMediaQuery): () => void {
  const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (mediaQuery: string) => makeMediaQueryList(mediaQuery, query.prefersLight),
  });
  return () => {
    if (original) {
      Object.defineProperty(window, 'matchMedia', original);
    } else {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  };
}

/**
 * Removes `window.matchMedia` entirely, for tests covering the (real, common)
 * case where it is unavailable. Returns a restore function — call it in
 * `afterEach`.
 */
export function withoutMatchMedia(): () => void {
  const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  delete (window as { matchMedia?: unknown }).matchMedia;
  return () => {
    if (original) {
      Object.defineProperty(window, 'matchMedia', original);
    }
  };
}
