import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyTheme,
  chartColors,
  DEFAULT_THEME,
  loadTheme,
  nextTheme,
  saveTheme,
  THEME_STORAGE_KEY,
  THEME_TOKENS,
  THEMES,
  type Theme,
  type ThemeTokens,
} from './theme';

const TOKEN_KEYS: (keyof ThemeTokens)[] = [
  'bg',
  'panel',
  'line',
  'text',
  'muted',
  'online',
  'stale',
  'offline',
  'bannerStaleBg',
  'bannerStaleText',
  'bannerOfflineBg',
  'bannerOfflineText',
  'chartGrid',
  'chartAxis',
  'chartLine',
  'colorScheme',
];

describe('nextTheme', () => {
  it('cycles dark -> light -> green -> dark', () => {
    expect(nextTheme('dark')).toBe('light');
    expect(nextTheme('light')).toBe('green');
    expect(nextTheme('green')).toBe('dark');
  });
});

describe('THEME_TOKENS', () => {
  it('defines every token as a non-empty string for every theme', () => {
    for (const theme of THEMES) {
      const tokens = THEME_TOKENS[theme];
      for (const key of TOKEN_KEYS) {
        const value = tokens[key];
        expect(typeof value).toBe('string');
        expect((value as string).length).toBeGreaterThan(0);
      }
    }
  });

  it('reproduces the original dark palette exactly, since dark was the only theme before this system existed', () => {
    expect(THEME_TOKENS.dark).toEqual({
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
    });
  });
});

describe('chartColors', () => {
  it('pulls grid/axis/line straight from the theme tokens', () => {
    for (const theme of THEMES) {
      const tokens = THEME_TOKENS[theme];
      expect(chartColors(theme)).toEqual({
        grid: tokens.chartGrid,
        axis: tokens.chartAxis,
        line: tokens.chartLine,
      });
    }
  });
});

describe('applyTheme', () => {
  it('sets CSS custom properties, color-scheme and data-theme on the root element', () => {
    const root = document.createElement('div');
    applyTheme('light', root);

    const tokens = THEME_TOKENS.light;
    expect(root.style.getPropertyValue('--bg')).toBe(tokens.bg);
    expect(root.style.getPropertyValue('--panel')).toBe(tokens.panel);
    expect(root.style.getPropertyValue('--line')).toBe(tokens.line);
    expect(root.style.getPropertyValue('--text')).toBe(tokens.text);
    expect(root.style.getPropertyValue('--muted')).toBe(tokens.muted);
    expect(root.style.getPropertyValue('--online')).toBe(tokens.online);
    expect(root.style.getPropertyValue('--stale')).toBe(tokens.stale);
    expect(root.style.getPropertyValue('--offline')).toBe(tokens.offline);
    expect(root.style.getPropertyValue('--banner-stale-bg')).toBe(tokens.bannerStaleBg);
    expect(root.style.getPropertyValue('--banner-stale-text')).toBe(tokens.bannerStaleText);
    expect(root.style.getPropertyValue('--banner-offline-bg')).toBe(tokens.bannerOfflineBg);
    expect(root.style.getPropertyValue('--banner-offline-text')).toBe(tokens.bannerOfflineText);
    expect(root.style.getPropertyValue('--chart-grid')).toBe(tokens.chartGrid);
    expect(root.style.getPropertyValue('--chart-axis')).toBe(tokens.chartAxis);
    expect(root.style.getPropertyValue('--chart-line')).toBe(tokens.chartLine);
    expect(root.style.colorScheme).toBe(tokens.colorScheme);
    expect(root.dataset.theme).toBe('light');
  });
});

describe('loadTheme', () => {
  let getItemSpy: ReturnType<typeof vi.spyOn>;

  afterEach(() => {
    getItemSpy.mockRestore();
  });

  it('returns the default theme when nothing is stored', () => {
    getItemSpy = vi.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue(null);
    expect(loadTheme()).toBe(DEFAULT_THEME);
  });

  it('returns the default theme when the stored value is not a recognised theme', () => {
    getItemSpy = vi.spyOn(window.localStorage.__proto__, 'getItem').mockReturnValue('not-a-theme');
    expect(loadTheme()).toBe(DEFAULT_THEME);
  });

  // Safari private mode and hardened browser profiles make localStorage *throw*
  // rather than return null; the dashboard must still paint, not fail to mount.
  it('returns the default theme when reading storage throws', () => {
    getItemSpy = vi.spyOn(window.localStorage.__proto__, 'getItem').mockImplementation(() => {
      throw new Error('storage is disabled');
    });
    expect(loadTheme()).toBe(DEFAULT_THEME);
  });
});

describe('saveTheme / loadTheme round trip', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    window.localStorage.clear();
  });

  it('writes the theme under THEME_STORAGE_KEY', () => {
    const setItemSpy = vi.spyOn(window.localStorage.__proto__, 'setItem');
    const theme: Theme = 'green';

    saveTheme(theme);

    expect(setItemSpy).toHaveBeenCalledWith(THEME_STORAGE_KEY, theme);
    setItemSpy.mockRestore();
  });

  it('round-trips through localStorage', () => {
    saveTheme('green');
    expect(loadTheme()).toBe('green');
  });

  // Losing the *persistence* of a theme choice must never cost the user the
  // theme change itself, so a throwing write is swallowed rather than propagated.
  it('swallows a throwing write instead of propagating it to the caller', () => {
    const setItemSpy = vi.spyOn(window.localStorage.__proto__, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });

    expect(() => saveTheme('light')).not.toThrow();

    setItemSpy.mockRestore();
  });
});
