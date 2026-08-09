import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../state/themePreference';
import { stubMatchMedia } from '../test-utils/matchMedia';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  let restoreMatchMedia: (() => void) | null = null;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    // Always runs, even if an assertion above throws — so a stub never
    // leaks into a later test and makes it order-dependent.
    restoreMatchMedia?.();
    restoreMatchMedia = null;
    document.documentElement.removeAttribute('data-theme');
    window.localStorage.clear();
  });

  it('resolves to light when nothing is stored and the system prefers light', () => {
    restoreMatchMedia = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('resolves to dark when nothing is stored and the system prefers dark', () => {
    restoreMatchMedia = stubMatchMedia({ prefersLight: false });
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('prefers a stored theme over the system preference', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    restoreMatchMedia = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('dark');
  });

  it('toggleTheme flips the theme, updates the document and persists the choice', () => {
    restoreMatchMedia = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggleTheme());

    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('setTheme is idempotent when set to the current theme', () => {
    restoreMatchMedia = stubMatchMedia({ prefersLight: true });
    const { result } = renderHook(() => useTheme());

    act(() => result.current.setTheme('light'));

    expect(result.current.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
