/**
 * Runtime configuration.
 *
 * The API base URL is build-time injected by Vite so the same bundle can be pointed at a
 * local API or a deployed one; the localhost default keeps `npm run dev` working with no
 * .env file at all, which is the common case for an operator running the stack locally.
 */

const DEFAULT_ANALYTICS_API_URL = 'http://localhost:4002';

/** A trailing slash would produce `//api/stream` once we append paths, so strip it. */
function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Resolve the Analytics API base URL from an env bag. Exported (rather than only reading
 * import.meta.env) so the defaulting rule is directly testable without a Vite build.
 */
export function resolveAnalyticsApiUrl(env: Record<string, unknown>): string {
  const raw = env['VITE_ANALYTICS_API_URL'];
  if (typeof raw !== 'string' || raw.trim() === '') {
    return DEFAULT_ANALYTICS_API_URL;
  }
  return stripTrailingSlash(raw.trim());
}

export const ANALYTICS_API_URL = resolveAnalyticsApiUrl(
  import.meta.env as unknown as Record<string, unknown>,
);

/** The SSE endpoint carrying `event: update` snapshot frames. */
export const STREAM_URL = `${ANALYTICS_API_URL}/api/stream`;

export { DEFAULT_ANALYTICS_API_URL };
