/**
 * Operator view: hydrate once over REST, then live-update from SSE.
 *
 * Hydration exists only so the first paint is not blank and a dead API is
 * obvious immediately; from the first `update` frame onwards the snapshot is
 * the single source of truth, and hydrated values are discarded.
 */

import { useEffect, useMemo, useState } from 'react';
import { hydrate, type HydrationResult } from './api/client';
import AnomalyList from './components/AnomalyList';
import DeviceHealthGrid from './components/DeviceHealthGrid';
import KpiTiles from './components/KpiTiles';
import MetricChart from './components/MetricChart';
import StatusBanners from './components/StatusBanners';
import { useAnalyticsStream, type UseAnalyticsStreamOptions } from './hooks/useAnalyticsStream';
import { useTheme } from './hooks/useTheme';
import { appendSnapshot, emptySeries, type RollingSeries } from './state/rollingSeries';
import { nextTheme, chartColors } from './theme';
import { METRICS, type AnomalyRecord, type DeviceHealth, type Kpis } from './types';

export interface AppProps {
  /** Injectable so tests can drive a fake EventSource. */
  streamOptions?: UseAnalyticsStreamOptions;
  /** Injectable so tests can stub or fail hydration. */
  hydrateFn?: typeof hydrate;
  /** Fixed chart width; charts are responsive when omitted. */
  chartWidth?: number;
}

interface ViewModel {
  kpis: Kpis | null;
  devices: DeviceHealth[];
  anomalies: AnomalyRecord[];
  stale: boolean;
}

/** One-shot REST hydration; a failure is surfaced, never silently swallowed. */
function useHydration(hydrateFn: typeof hydrate) {
  const [hydration, setHydration] = useState<HydrationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    hydrateFn()
      .then((result) => !cancelled && setHydration(result))
      .catch((cause: unknown) => !cancelled && setError(String(cause)));
    return () => {
      cancelled = true;
    };
  }, [hydrateFn]);

  return { hydration, error };
}

/** Frames win over hydration: once live, the snapshot is the only truth. */
function toViewModel(
  snapshot: ReturnType<typeof useAnalyticsStream>['snapshot'],
  hydration: HydrationResult | null,
): ViewModel {
  if (snapshot) {
    return {
      kpis: snapshot.kpis,
      devices: snapshot.devices,
      anomalies: snapshot.anomalies,
      stale: snapshot.stale,
    };
  }
  return {
    kpis: hydration?.kpis ?? null,
    devices: hydration?.devices ?? [],
    anomalies: hydration?.anomalies ?? [],
    stale: hydration?.stale ?? false,
  };
}

export default function App({ streamOptions, hydrateFn = hydrate, chartWidth }: AppProps) {
  const { snapshot, connectionState, lastFrameTs } = useAnalyticsStream(streamOptions ?? {});
  const { theme, cycle } = useTheme();
  const { hydration, error } = useHydration(hydrateFn);
  const [series, setSeries] = useState<RollingSeries>(emptySeries);

  useEffect(() => {
    if (snapshot) setSeries((current) => appendSnapshot(current, snapshot));
  }, [snapshot]);

  const view = useMemo(() => toViewModel(snapshot, hydration), [snapshot, hydration]);

  return (
    <main className="app">
      <header>
        <h1>Fleet Telemetry Dashboard</h1>
        <span data-testid="connection-state">{connectionState}</span>
        {lastFrameTs !== null && (
          <span data-testid="last-frame-ts">last frame {new Date(lastFrameTs).toISOString()}</span>
        )}
        <button
          type="button"
          className="theme-toggle"
          data-testid="theme-toggle"
          aria-label={`Theme: ${theme}. Switch to ${nextTheme(theme)}.`}
          onClick={cycle}
        >
          {theme}
        </button>
      </header>

      <StatusBanners stale={view.stale} connectionState={connectionState} />
      {error !== null && (
        <div className="banner banner-ui-disconnected" role="alert" data-testid="hydration-error">
          Could not reach the Analytics API for initial data.
        </div>
      )}

      <KpiTiles kpis={view.kpis} />

      <div className="charts">
        {METRICS.map((metric) => (
          <MetricChart
            key={metric}
            metric={metric}
            points={series[metric]}
            colors={chartColors(theme)}
            {...(chartWidth === undefined ? {} : { width: chartWidth })}
          />
        ))}
      </div>

      <DeviceHealthGrid devices={view.devices} />
      <AnomalyList anomalies={view.anomalies} />
    </main>
  );
}
