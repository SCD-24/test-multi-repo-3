import { describe, expect, it } from 'vitest';
import {
  ANALYTICS_API_URL,
  DEFAULT_ANALYTICS_API_URL,
  STREAM_URL,
  resolveAnalyticsApiUrl,
} from './config';

describe('resolveAnalyticsApiUrl', () => {
  it('falls back to the localhost default when the var is absent', () => {
    expect(resolveAnalyticsApiUrl({})).toBe(DEFAULT_ANALYTICS_API_URL);
  });

  it('falls back when the var is blank or not a string', () => {
    expect(resolveAnalyticsApiUrl({ VITE_ANALYTICS_API_URL: '   ' })).toBe(
      DEFAULT_ANALYTICS_API_URL,
    );
    expect(resolveAnalyticsApiUrl({ VITE_ANALYTICS_API_URL: 42 })).toBe(
      DEFAULT_ANALYTICS_API_URL,
    );
  });

  it('uses an explicit override', () => {
    expect(resolveAnalyticsApiUrl({ VITE_ANALYTICS_API_URL: 'https://api.example.com' })).toBe(
      'https://api.example.com',
    );
  });

  it('trims whitespace and strips trailing slashes', () => {
    expect(resolveAnalyticsApiUrl({ VITE_ANALYTICS_API_URL: '  https://api.example.com//  ' })).toBe(
      'https://api.example.com',
    );
  });
});

describe('derived constants', () => {
  it('builds the stream URL from the resolved base', () => {
    expect(STREAM_URL).toBe(`${ANALYTICS_API_URL}/api/stream`);
  });

  it('defaults the base URL in the test environment', () => {
    expect(ANALYTICS_API_URL).toBe(DEFAULT_ANALYTICS_API_URL);
  });
});
