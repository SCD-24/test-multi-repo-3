import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { HydrationResult } from './api/client';
import { FakeEventSource, fakeEventSourceFactory } from './test-utils/fakeEventSource';
import {
  BASE_TS,
  makeAnomaly,
  makeBucket,
  makeDevice,
  makeKpis,
  makeReading,
  makeSnapshot,
} from './test-utils/fixtures';
import { stubMatchMedia } from './test-utils/matchMedia';

const streamOptions = {
  url: 'http://api.test/api/stream',
  factory: fakeEventSourceFactory,
  baseDelayMs: 100,
  maxDelayMs: 1_000,
  clock: () => BASE_TS,
};

function hydration(overrides: Partial<HydrationResult> = {}): HydrationResult {
  return {
    kpis: makeKpis({ activeDevices: 1, anomalyCount: 0 }),
    devices: [makeDevice({ deviceId: 'dev-hydrated-1', siteId: 'site-north' })],
    anomalies: [],
    stale: false,
    ...overrides,
  };
}

function renderApp(overrides: { hydrateFn?: () => Promise<HydrationResult> } = {}) {
  const hydrateFn = overrides.hydrateFn ?? (async () => hydration());
  return render(
    <App
      streamOptions={streamOptions}
      hydrateFn={hydrateFn as unknown as typeof import('./api/client').hydrate}
      chartWidth={400}
    />,
  );
}

describe('App', () => {
  beforeEach(() => FakeEventSource.reset());
  afterEach(() => vi.useRealTimers());

  it('paints hydrated data before any frame arrives', async () => {
    renderApp();
    expect(screen.getByTestId('connection-state')).toHaveTextContent('connecting');
    await waitFor(() =>
      expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument(),
    );
    // One "waiting for <metric> data" skeleton per metric chart: no history is fetched on load.
    expect(screen.getAllByRole('status', { name: /^waiting for .+ data$/i })).toHaveLength(3);
  });

  it('updates the whole view from one live frame', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    const snapshot = makeSnapshot({
      stale: false,
      kpis: makeKpis({ activeDevices: 11, anomalyCount: 2 }),
      devices: [
        makeDevice({ deviceId: 'dev-north-1', status: 'online', lastSeenTs: BASE_TS }),
        makeDevice({ deviceId: 'dev-south-4', siteId: 'site-south', status: 'offline' }),
      ],
      anomalies: [makeAnomaly({ reading: makeReading({ id: 'a-1' }), zScore: 6.5 })],
      latestBuckets: [makeBucket({ metric: 'temperature', windowStart: BASE_TS, avg: 23.4 })],
    });
    act(() => FakeEventSource.last().emitSnapshot(snapshot));

    expect(screen.getByTestId('connection-state')).toHaveTextContent('live');
    expect(within(screen.getByTestId('kpi-active-devices')).getByText('11')).toBeInTheDocument();
    expect(screen.getByTestId('status-dev-south-4')).toHaveTextContent('offline');
    expect(screen.getByTestId('anomaly-a-1')).toHaveTextContent('z=6.50');
    expect(screen.queryByTestId('device-dev-hydrated-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('last-frame-ts')).toBeInTheDocument();
  });

  it('fills the temperature chart as successive frames arrive', async () => {
    const { container } = renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    for (let index = 0; index < 3; index += 1) {
      act(() =>
        FakeEventSource.last().emitSnapshot(
          makeSnapshot({
            latestBuckets: [
              makeBucket({ metric: 'temperature', windowStart: BASE_TS + index * 10_000 }),
            ],
          }),
        ),
      );
    }

    expect(screen.getByTestId('chart-temperature')).toHaveAttribute('data-points', '3');
    expect(container.querySelectorAll('.recharts-line-dot').length).toBeGreaterThanOrEqual(3);
  });

  it('shows the API-stale banner when the frame reports staleness', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    act(() => FakeEventSource.last().emitSnapshot(makeSnapshot({ stale: true })));

    expect(screen.getByTestId('banner-api-stale')).toBeInTheDocument();
    expect(screen.queryByTestId('banner-ui-disconnected')).not.toBeInTheDocument();
  });

  it('shows the UI-disconnected banner when the stream drops', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    act(() => FakeEventSource.last().fireError());

    expect(screen.getByTestId('banner-ui-disconnected')).toBeInTheDocument();
    expect(screen.getByTestId('connection-state')).toHaveTextContent('disconnected');
  });

  it('surfaces a failed hydration instead of showing an empty dashboard silently', async () => {
    renderApp({ hydrateFn: async () => Promise.reject(new Error('network down')) });
    await waitFor(() => expect(screen.getByTestId('hydration-error')).toBeInTheDocument());
  });

  it('closes the stream on unmount', async () => {
    const { unmount } = renderApp();
    const source = FakeEventSource.last();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());
    unmount();
    expect(source.closed).toBe(true);
  });
});

describe('App theming', () => {
  let restoreMatchMedia: (() => void) | null = null;

  beforeEach(() => {
    FakeEventSource.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreMatchMedia?.();
    restoreMatchMedia = null;
    document.documentElement.removeAttribute('data-theme');
    window.localStorage.removeItem('dashboard.theme');
  });

  it('resolves the OS light preference on first paint and offers the dark theme', async () => {
    restoreMatchMedia = stubMatchMedia({ prefersLight: true });
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByTestId('theme-toggle')).toHaveAccessibleName(/dark/i);
  });

  it('switches to dark on click and persists the choice', async () => {
    restoreMatchMedia = stubMatchMedia({ prefersLight: true });
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    act(() => fireEvent.click(screen.getByTestId('theme-toggle')));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('dashboard.theme')).toBe('dark');
  });

  it('a stored choice wins over the OS preference', async () => {
    window.localStorage.setItem('dashboard.theme', 'light');
    restoreMatchMedia = stubMatchMedia({ prefersLight: false });
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('App motion layer integration', () => {
  let originalMatchMedia: typeof window.matchMedia | undefined;

  beforeEach(() => {
    FakeEventSource.reset();
    originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalMatchMedia === undefined) {
      // @ts-expect-error - restoring jsdom's default absence of matchMedia
      delete window.matchMedia;
    } else {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('reflects an exact live KPI value via data-value', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    act(() =>
      FakeEventSource.last().emitSnapshot(
        makeSnapshot({ kpis: makeKpis({ activeDevices: 11, anomalyCount: 2 }) }),
      ),
    );

    const tile = screen.getByTestId('kpi-active-devices');
    const valueEl = tile.querySelector('.value');
    expect(valueEl).toHaveAttribute('data-value', '11');
  });

  it('flags only a genuinely new anomaly row with data-enter, not one already seen', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    // First frame to carry any anomaly: it is new relative to everything seen so far.
    act(() =>
      FakeEventSource.last().emitSnapshot(
        makeSnapshot({ anomalies: [makeAnomaly({ reading: makeReading({ id: 'a-first' }) })] }),
      ),
    );
    expect(screen.getByTestId('anomaly-a-first').getAttribute('data-enter')).toBe('true');

    // Let the entrance flag clear (~120ms) before introducing the next frame.
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(screen.getByTestId('anomaly-a-first').getAttribute('data-enter')).not.toBe('true');

    // Second frame: 'a-first' was already seen, 'a-second' is genuinely new.
    act(() =>
      FakeEventSource.last().emitSnapshot(
        makeSnapshot({
          anomalies: [
            makeAnomaly({ reading: makeReading({ id: 'a-first' }) }),
            makeAnomaly({ reading: makeReading({ id: 'a-second' }) }),
          ],
        }),
      ),
    );

    expect(screen.getByTestId('anomaly-a-second').getAttribute('data-enter')).toBe('true');
    expect(screen.getByTestId('anomaly-a-first').getAttribute('data-enter')).not.toBe('true');
  });

  it('shows the disconnected banner immediately and lets it linger while exiting on recovery', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    act(() => FakeEventSource.last().fireError());

    const banner = screen.getByTestId('banner-ui-disconnected');
    expect(banner).toBeInTheDocument();
    expect(['entering', 'entered']).toContain(banner.getAttribute('data-presence'));

    act(() => FakeEventSource.last().emitSnapshot(makeSnapshot()));

    expect(screen.getByTestId('banner-ui-disconnected')).toBeInTheDocument();
    expect(screen.getByTestId('banner-ui-disconnected')).toHaveAttribute('data-presence', 'exiting');

    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(screen.queryByTestId('banner-ui-disconnected')).not.toBeInTheDocument();
  });
});
