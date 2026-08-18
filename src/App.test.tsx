import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { HydrationResult } from './api/client';
import { FakeEventSource, fakeEventSourceFactory } from './test-utils/fakeEventSource';
import { chartColors } from './theme';
import {
  BASE_TS,
  makeAnomaly,
  makeBucket,
  makeDevice,
  makeKpis,
  makeReading,
  makeSnapshot,
} from './test-utils/fixtures';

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
    // One "waiting for data" per metric chart: no history is fetched on load.
    expect(screen.getAllByText(/waiting for data/i)).toHaveLength(3);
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
  beforeEach(() => {
    FakeEventSource.reset();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    document.documentElement.removeAttribute('style');
    delete document.documentElement.dataset.theme;
  });

  it('shows a theme toggle in the header', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    const header = within(screen.getByRole('banner'));
    expect(header.getByTestId('theme-toggle')).toBeInTheDocument();
    expect(header.getByTestId('theme-toggle')).toHaveAccessibleName(/theme/i);
  });

  it('cycles the theme through all three palettes on repeated clicks', async () => {
    renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    const user = userEvent.setup();
    const toggle = screen.getByTestId('theme-toggle');

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('green');

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('changes the chart line color with the theme', async () => {
    const { container } = renderApp();
    await waitFor(() => expect(screen.getByTestId('device-dev-hydrated-1')).toBeInTheDocument());

    for (let index = 0; index < 2; index += 1) {
      act(() =>
        FakeEventSource.last().emitSnapshot(
          makeSnapshot({
            latestBuckets: [
              makeBucket({ metric: 'temperature', windowStart: BASE_TS + index * 10_000, avg: 23.4 }),
            ],
          }),
        ),
      );
    }

    expect(container.querySelector('.recharts-line-curve')).toHaveAttribute(
      'stroke',
      chartColors('dark').line,
    );

    const user = userEvent.setup();
    await user.click(screen.getByTestId('theme-toggle'));

    expect(container.querySelector('.recharts-line-curve')).toHaveAttribute(
      'stroke',
      chartColors('light').line,
    );
  });

  it('applies a theme already in localStorage on first paint', async () => {
    window.localStorage.setItem('dashboard-theme', 'green');

    renderApp();
    await waitFor(() => expect(screen.getByTestId('theme-toggle')).toBeInTheDocument());

    expect(document.documentElement.dataset.theme).toBe('green');
    expect(screen.getByTestId('theme-toggle')).toHaveTextContent('green');
  });
});
