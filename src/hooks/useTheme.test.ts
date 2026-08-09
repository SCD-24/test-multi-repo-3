import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../state/themePreference';
import { stubMatchMedia } from '../test-utils/matchMedia';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    window.localStorage.clear();
  });

  it('resolves to light when nothing is stored and the system prefers light', () => {
    const restore = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');

    restore();
  });

  it('resolves to dark when nothing is stored and the system prefers dark', () => {
    const restore = stubMatchMedia({ prefersLight: false });
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    restore();
  });

  it('prefers a stored theme over the system preference', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const restore = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('dark');

    restore();
  });

  it('toggleTheme flips the theme, updates the document and persists the choice', () => {
    const restore = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggleTheme());

    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    restore();
  });

  it('setTheme is idempotent when set to the current theme', () => {
    const restore = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    act(() => result.current.setTheme('light'));

    expect(result.current.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');

    restore();
  });
});
