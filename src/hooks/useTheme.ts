/**
 * Theme control: the single place that owns the resolved light/dark theme
 * and applies it to the document.
 *
 * There is deliberately NO subscription to OS theme-preference changes after
 * mount: once a choice exists (stored or the initial system read), a live
 * OS change is never allowed to silently override what the operator is
 * looking at or chose. Re-resolving live would make the theme feel random —
 * the operator's own toggle always wins from here on.
 */
import { useEffect, useState } from 'react';
import { resolveInitialTheme, storeTheme, type Theme } from '../state/themePreference';

export interface ThemeControl {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export function useTheme(): ThemeControl {
  const [theme, setThemeState] = useState<Theme>(resolveInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Persists only on an explicit choice — mounting with the resolved
  // initial theme must never itself write to storage, or a page that never
  // touched the toggle would look, to the next mount, like it had.
  const setTheme = (next: Theme) => {
    setThemeState(next);
    storeTheme(next);
  };

  // Derives the next value from the previous state, not the render closure's
  // `theme`, so two toggles dispatched in one batch don't both read the same
  // stale value and collapse into a no-op flip.
  const toggleTheme = () => {
    setThemeState((previous) => {
      const next = previous === 'dark' ? 'light' : 'dark';
      storeTheme(next);
      return next;
    });
  };

  return { theme, setTheme, toggleTheme };
}
