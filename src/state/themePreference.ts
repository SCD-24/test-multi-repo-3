/**
 * Theme preference: where the operator's light/dark choice is read from and
 * written to.
 *
 * A stored choice always wins over the OS preference once one exists — see
 * useTheme, which never re-resolves the OS preference after mount. Every
 * browser-API access here is wrapped in try/catch: private-mode Safari throws
 * on localStorage access, and a theme preference must never be able to blank
 * the dashboard by throwing during render.
 */

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'dashboard.theme';

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/** Returns null (never throws) when nothing is stored, the value is junk, or storage is unavailable. */
export function readStoredTheme(): Theme | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Best-effort write: a storage failure must never propagate into the UI. */
export function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode, quota) — the in-memory choice still applies this session.
  }
}

/** Reads the OS preference; defaults to 'dark' (this app's existing default) when matchMedia is unavailable. */
export function systemTheme(): Theme {
  try {
    if (typeof window.matchMedia !== 'function') return 'dark';
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** A stored choice beats the OS preference; the OS preference is only a fallback for a first-ever visit. */
export function resolveInitialTheme(): Theme {
  return readStoredTheme() ?? systemTheme();
}
