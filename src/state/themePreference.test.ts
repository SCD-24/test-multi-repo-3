import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubMatchMedia, withoutMatchMedia } from '../test-utils/matchMedia';
import {
  THEME_STORAGE_KEY,
  readStoredTheme,
  resolveInitialTheme,
  storeTheme,
  systemTheme,
} from './themePreference';

function makeLocalStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;
}

function makeThrowingLocalStorage(): Storage {
  return {
    getItem: () => {
      throw new DOMException('blocked');
    },
    setItem: () => {
      throw new DOMException('blocked');
    },
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    get length() {
      return 0;
    },
  } as Storage;
}

const originalLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');

function stubLocalStorage(storage: Storage): void {
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
}

afterEach(() => {
  if (originalLocalStorage) {
    Object.defineProperty(window, 'localStorage', originalLocalStorage);
  }
});

describe('readStoredTheme', () => {
  it("returns 'light' when localStorage holds 'light'", () => {
    stubLocalStorage(makeLocalStorage({ [THEME_STORAGE_KEY]: 'light' }));
    expect(readStoredTheme()).toBe('light');
  });

  it("returns 'dark' when localStorage holds 'dark'", () => {
    stubLocalStorage(makeLocalStorage({ [THEME_STORAGE_KEY]: 'dark' }));
    expect(readStoredTheme()).toBe('dark');
  });

  it('returns null when the key is absent', () => {
    stubLocalStorage(makeLocalStorage());
    expect(readStoredTheme()).toBeNull();
  });

  it('returns null when the key holds a junk value', () => {
    stubLocalStorage(makeLocalStorage({ [THEME_STORAGE_KEY]: 'blue' }));
    expect(readStoredTheme()).toBeNull();
    stubLocalStorage(makeLocalStorage({ [THEME_STORAGE_KEY]: '' }));
    expect(readStoredTheme()).toBeNull();
  });

  it('returns null (does not throw) when localStorage.getItem throws', () => {
    stubLocalStorage(makeThrowingLocalStorage());
    expect(() => readStoredTheme()).not.toThrow();
    expect(readStoredTheme()).toBeNull();
  });
});

describe('storeTheme', () => {
  it("calls localStorage.setItem('dashboard.theme', 'dark') with exactly that key and value", () => {
    const setItem = vi.fn();
    stubLocalStorage({ ...makeLocalStorage(), setItem } as Storage);
    storeTheme('dark');
    expect(setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'dark');
  });

  it('does not propagate when localStorage.setItem throws', () => {
    stubLocalStorage(makeThrowingLocalStorage());
    expect(() => storeTheme('light')).not.toThrow();
  });
});

describe('systemTheme', () => {
  it("returns 'light' when the OS prefers light", () => {
    const restore = stubMatchMedia({ prefersLight: true });
    try {
      expect(systemTheme()).toBe('light');
    } finally {
      restore();
    }
  });

  it("returns 'dark' when the OS prefers dark", () => {
    const restore = stubMatchMedia({ prefersLight: false });
    try {
      expect(systemTheme()).toBe('dark');
    } finally {
      restore();
    }
  });

  it("returns 'dark' when matchMedia is missing entirely", () => {
    const restore = withoutMatchMedia();
    try {
      expect(systemTheme()).toBe('dark');
    } finally {
      restore();
    }
  });
});

describe('resolveInitialTheme', () => {
  it('returns the stored value even when the system reports a different preference', () => {
    stubLocalStorage(makeLocalStorage({ [THEME_STORAGE_KEY]: 'light' }));
    const restore = stubMatchMedia({ prefersLight: false });
    try {
      expect(resolveInitialTheme()).toBe('light');
    } finally {
      restore();
    }
  });

  it("falls back to systemTheme()'s result when nothing is stored", () => {
    stubLocalStorage(makeLocalStorage());
    const restore = stubMatchMedia({ prefersLight: true });
    try {
      expect(resolveInitialTheme()).toBe(systemTheme());
    } finally {
      restore();
    }
  });
});
