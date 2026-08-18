/**
 * React binding for the dashboard's theme.
 *
 * The theme choice needs to be persisted (localStorage) and pushed onto the
 * DOM as CSS custom properties (`applyTheme`) any time it changes, including
 * on first mount. Keeping that lifecycle wiring in a hook — rather than in
 * whichever component happens to render the theme toggle — means components
 * only ever deal with plain React state and a `cycle` callback.
 */

import { useEffect, useState } from 'react';
import { applyTheme, loadTheme, nextTheme, saveTheme, THEME_TOKENS, type Theme, type ThemeTokens } from '../theme';

/** Everything a component needs to read and change the active theme. */
export interface ThemeControl {
  theme: Theme;
  tokens: ThemeTokens;
  cycle: () => void;
}

/**
 * Owns the active theme: initializes it from whatever was last persisted,
 * applies it to the DOM whenever it changes, and exposes `cycle` to advance
 * to the next theme (persisting and applying it in turn).
 */
export function useTheme(): ThemeControl {
  const [theme, setTheme] = useState<Theme>(loadTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const cycle = (): void => {
    setTheme((current) => {
      const next = nextTheme(current);
      saveTheme(next);
      return next;
    });
  };

  return { theme, tokens: THEME_TOKENS[theme], cycle };
}
