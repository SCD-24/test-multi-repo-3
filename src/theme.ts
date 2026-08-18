/**
 * Single source of truth for the dashboard's theming system.
 *
 * The palette used to live only as CSS custom properties in styles.css, which
 * meant there was no typed, testable way to enumerate themes, switch between
 * them at runtime, or know which values a chart needed for its canvas/SVG
 * strokes (those can't just read a CSS var). Centralising the token values
 * here lets the CSS, the theme toggle UI and chart rendering all agree on
 * exactly the same set of colors, and lets us unit test that every theme is
 * complete before it ever reaches the DOM.
 */

/** The set of themes the dashboard supports, in toggle/cycle order. */
export type Theme = 'dark' | 'light' | 'green';

/** Canonical ordering used by `nextTheme` and by any UI that lists themes. */
export const THEMES: Theme[] = ['dark', 'light', 'green'];

/** Theme applied before any persisted preference has been read. */
export const DEFAULT_THEME: Theme = 'dark';

/** localStorage key the persisted theme choice is stored under. */
export const THEME_STORAGE_KEY = 'dashboard-theme';

/**
 * Advances to the next theme in `THEMES`, wrapping around at the end, so a
 * single "toggle theme" button can cycle dark -> light -> green -> dark
 * without the caller needing to know the list's contents or length.
 */
export function nextTheme(current: Theme): Theme {
  const index = THEMES.indexOf(current);
  return THEMES[(index + 1) % THEMES.length] ?? DEFAULT_THEME;
}

/**
 * The full set of colors a theme must define. Kept as plain hex strings
 * (rather than e.g. HSL objects) so they can be written straight into CSS
 * custom properties and into chart drawing code with no conversion step.
 */
export interface ThemeTokens {
  bg: string;
  panel: string;
  line: string;
  text: string;
  muted: string;
  online: string;
  stale: string;
  offline: string;
  bannerStaleBg: string;
  bannerStaleText: string;
  bannerOfflineBg: string;
  bannerOfflineText: string;
  chartGrid: string;
  chartAxis: string;
  chartLine: string;
  colorScheme: 'dark' | 'light';
}

/**
 * The three supported palettes. `dark` reproduces the original styles.css
 * `:root` values verbatim so switching themes is a no-op for existing users
 * until they explicitly pick something else.
 */
export const THEME_TOKENS: Record<Theme, ThemeTokens> = {
  dark: {
    bg: '#0f1319',
    panel: '#171d26',
    line: '#232c38',
    text: '#e6edf3',
    muted: '#93a1b1',
    online: '#35c46a',
    stale: '#e0b341',
    offline: '#e05c5c',
    bannerStaleBg: '#4a3a10',
    bannerStaleText: '#f3d488',
    bannerOfflineBg: '#4a1616',
    bannerOfflineText: '#f0a5a5',
    chartGrid: '#232c38',
    chartAxis: '#93a1b1',
    chartLine: '#4aa3ff',
    colorScheme: 'dark',
  },
  light: {
    bg: '#f6f8fa',
    panel: '#ffffff',
    line: '#d8dee6',
    text: '#1b2430',
    muted: '#5c6b7a',
    online: '#15803d',
    stale: '#8a5f05',
    offline: '#c0392b',
    bannerStaleBg: '#fdf3d6',
    bannerStaleText: '#6b4c05',
    bannerOfflineBg: '#fdeaea',
    bannerOfflineText: '#8f2018',
    chartGrid: '#d8dee6',
    chartAxis: '#5c6b7a',
    chartLine: '#1f6feb',
    colorScheme: 'light',
  },
  green: {
    bg: '#071a0f',
    panel: '#0d2818',
    line: '#1c4a2c',
    text: '#d8f5e0',
    muted: '#7fbf95',
    online: '#48e08a',
    stale: '#d9c04a',
    offline: '#e07a5c',
    bannerStaleBg: '#2f3a12',
    bannerStaleText: '#e7e08f',
    bannerOfflineBg: '#3a1f18',
    bannerOfflineText: '#f0b7a5',
    chartGrid: '#1c4a2c',
    chartAxis: '#7fbf95',
    chartLine: '#4ade80',
    colorScheme: 'dark',
  },
};

/** The subset of a theme's tokens that chart-drawing code (canvas/SVG) needs directly. */
export interface ChartColors {
  grid: string;
  axis: string;
  line: string;
}

/**
 * Charts don't read CSS custom properties (canvas strokes need real color
 * values), so they pull their three colors straight from the token table
 * instead of the DOM.
 */
export function chartColors(theme: Theme): ChartColors {
  const tokens = THEME_TOKENS[theme];
  return {
    grid: tokens.chartGrid,
    axis: tokens.chartAxis,
    line: tokens.chartLine,
  };
}

/**
 * Pushes a theme's tokens onto the DOM as CSS custom properties, so existing
 * CSS (`var(--bg)` etc.) picks up the change with no re-render required.
 * Also mirrors `color-scheme` (for native form control / scrollbar styling)
 * and stamps `data-theme` on the root, which CSS can use for anything a
 * custom property alone can't express.
 */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  const tokens = THEME_TOKENS[theme];
  root.style.setProperty('--bg', tokens.bg);
  root.style.setProperty('--panel', tokens.panel);
  root.style.setProperty('--line', tokens.line);
  root.style.setProperty('--text', tokens.text);
  root.style.setProperty('--muted', tokens.muted);
  root.style.setProperty('--online', tokens.online);
  root.style.setProperty('--stale', tokens.stale);
  root.style.setProperty('--offline', tokens.offline);
  root.style.setProperty('--banner-stale-bg', tokens.bannerStaleBg);
  root.style.setProperty('--banner-stale-text', tokens.bannerStaleText);
  root.style.setProperty('--banner-offline-bg', tokens.bannerOfflineBg);
  root.style.setProperty('--banner-offline-text', tokens.bannerOfflineText);
  root.style.setProperty('--chart-grid', tokens.chartGrid);
  root.style.setProperty('--chart-axis', tokens.chartAxis);
  root.style.setProperty('--chart-line', tokens.chartLine);
  root.style.colorScheme = tokens.colorScheme;
  root.dataset.theme = theme;
}

/**
 * Reads the persisted theme choice. Falls back to `DEFAULT_THEME` whenever
 * there is nothing stored, the stored value isn't one of `THEMES` (e.g. from
 * an older build with a different theme set), or localStorage is unavailable
 * (private browsing, disabled storage, SSR-like environments) — a broken
 * theme preference should never crash the app.
 */
export function loadTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && (THEMES as string[]).includes(stored)) {
      return stored as Theme;
    }
  } catch {
    // localStorage inaccessible; fall through to default.
  }
  return DEFAULT_THEME;
}

/**
 * Persists the user's theme choice. Failures (quota exceeded, storage
 * disabled) are swallowed since losing the persisted preference is harmless
 * — the app just falls back to `DEFAULT_THEME` next load.
 */
export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore: persistence is best-effort.
  }
}
