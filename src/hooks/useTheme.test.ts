import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, THEME_TOKENS } from '../theme';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('style');
    delete document.documentElement.dataset.theme;
  });

  it('initializes from a persisted theme in localStorage', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'green');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('green');
  });

  it('falls back to the default theme when nothing is persisted', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('dark');
  });

  it('cycles dark -> light -> green -> dark', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('dark');

    act(() => result.current.cycle());
    expect(result.current.theme).toBe('light');

    act(() => result.current.cycle());
    expect(result.current.theme).toBe('green');

    act(() => result.current.cycle());
    expect(result.current.theme).toBe('dark');
  });

  it('persists each cycled theme to localStorage and applies it to the DOM', () => {
    const { result } = renderHook(() => useTheme());

    act(() => result.current.cycle());
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe(THEME_TOKENS.light.bg);

    act(() => result.current.cycle());
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('green');
    expect(document.documentElement.dataset.theme).toBe('green');
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe(THEME_TOKENS.green.bg);
  });
});
