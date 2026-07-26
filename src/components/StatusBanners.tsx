/**
 * The two distinct "not live" conditions, which are frequently confused.
 *
 * 1. API-stale: the Analytics API is up and talking to us, but IT lost the
 *    Telemetry Generator — buffered data is still worth showing, flagged as
 *    possibly behind.
 * 2. UI-disconnected: THIS browser lost its SSE link to the Analytics API — the
 *    API may be perfectly healthy; we simply are not receiving frames.
 *
 * They are independently triggered and can both be true at once (we dropped the
 * link while the API was already stale), so they render as separate banners
 * rather than one combined status line.
 */

import type { ConnectionState } from '../types';

export interface StatusBannersProps {
  /** snapshot.stale — the API's own report that its upstream went quiet. */
  stale: boolean;
  /** This UI's SSE link state. */
  connectionState: ConnectionState;
}

export default function StatusBanners({ stale, connectionState }: StatusBannersProps) {
  const disconnected = connectionState === 'disconnected';
  if (!stale && !disconnected) return null;

  return (
    <div className="banners">
      {stale && (
        <div className="banner banner-api-stale" role="status" data-testid="banner-api-stale">
          Analytics API has lost the telemetry generator — data may be behind.
        </div>
      )}
      {disconnected && (
        <div
          className="banner banner-ui-disconnected"
          role="alert"
          data-testid="banner-ui-disconnected"
        >
          Disconnected from the Analytics API — reconnecting…
        </div>
      )}
    </div>
  );
}
