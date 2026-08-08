import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeKpis, makeMetricSummary } from '../test-utils/fixtures';
import KpiTiles, { formatValue } from './KpiTiles';

describe('KpiTiles', () => {
  it('shows a waiting state before the first frame', () => {
    render(<KpiTiles kpis={null} />);
    expect(screen.getByText(/waiting for first frame/i)).toBeInTheDocument();
    expect(screen.queryByTestId('kpi-temperature')).not.toBeInTheDocument();
  });

  it('shows the Skeleton placeholder while kpis is null', () => {
    render(<KpiTiles kpis={null} />);
    expect(screen.getByRole('status', { name: /waiting for first frame/i })).toBeInTheDocument();
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('kpi-temperature')).not.toBeInTheDocument();
  });

  it('renders a tile per metric with avg, min, max, p95 and count', () => {
    render(<KpiTiles kpis={makeKpis()} />);

    const tile = within(screen.getByTestId('kpi-temperature'));
    expect(tile.getByText('Temperature')).toBeInTheDocument();
    expect(tile.getByText('22.0 C')).toBeInTheDocument();
    expect(tile.getByText('20.0')).toBeInTheDocument();
    expect(tile.getByText('24.0')).toBeInTheDocument();
    expect(tile.getByText('23.5')).toBeInTheDocument();
    expect(tile.getByText('12')).toBeInTheDocument();

    expect(within(screen.getByTestId('kpi-humidity')).getByText('45.0 %')).toBeInTheDocument();
    expect(within(screen.getByTestId('kpi-power_draw')).getByText('120.0 W')).toBeInTheDocument();
  });

  it('renders active device and anomaly counts', () => {
    render(<KpiTiles kpis={makeKpis({ activeDevices: 9, anomalyCount: 42 })} />);
    expect(within(screen.getByTestId('kpi-active-devices')).getByText('9')).toBeInTheDocument();
    expect(within(screen.getByTestId('kpi-anomalies')).getByText('42')).toBeInTheDocument();
  });

  it('renders a metric with no readings in the window as zeroes with a zero count', () => {
    // This is what an idle metric actually looks like: the API's stats helpers
    // return 0 for empty input rather than NaN, so the entry is still present.
    // Only `count` separates "no data" from "genuinely zero".
    const kpis = makeKpis({
      byMetric: [makeMetricSummary('humidity', { avg: 0, min: 0, max: 0, p95: 0, count: 0 })],
    });
    render(<KpiTiles kpis={kpis} />);

    const tile = within(screen.getByTestId('kpi-humidity'));
    expect(tile.getByText('0.0 %')).toBeInTheDocument();
    expect(tile.getByText('0')).toBeInTheDocument();
  });

  it('shows a placeholder for a metric missing from byMetric altogether', () => {
    // The API always sends all three, so this is contract drift rather than a
    // normal state — the tile degrades to a dash instead of rendering nothing.
    render(<KpiTiles kpis={makeKpis({ byMetric: [] })} />);
    const tile = within(screen.getByTestId('kpi-humidity'));
    expect(tile.getByText('— %')).toBeInTheDocument();
    expect(tile.getByText('0')).toBeInTheDocument();
  });

  it('renders tiles in the declared display order, not the order received', () => {
    const kpis = makeKpis({
      byMetric: [makeMetricSummary('power_draw'), makeMetricSummary('temperature')],
    });
    render(<KpiTiles kpis={kpis} />);

    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings.slice(0, 3)).toEqual(['Temperature', 'Humidity', 'Power Draw']);
  });

  it('carries the exact API value in data-value regardless of the tweened display', () => {
    const kpis = makeKpis({ byMetric: [makeMetricSummary('temperature', { avg: 22 })] });
    render(<KpiTiles kpis={kpis} />);

    const tile = screen.getByTestId('kpi-temperature');
    const value = tile.querySelector('.value');
    expect(value).not.toBeNull();
    expect(value).toHaveAttribute('data-value', formatValue(22));
  });

  it('does not mark a tile as changed on first paint', () => {
    render(<KpiTiles kpis={makeKpis()} />);
    const tile = screen.getByTestId('kpi-temperature');
    expect(tile.getAttribute('data-changed')).toBeNull();
  });

  it('marks a tile as changed after a rerender with a different value', () => {
    const kpis = makeKpis({ byMetric: [makeMetricSummary('temperature', { avg: 22 })] });
    const { rerender } = render(<KpiTiles kpis={kpis} />);
    expect(screen.getByTestId('kpi-temperature').getAttribute('data-changed')).toBeNull();

    const nextKpis = makeKpis({ byMetric: [makeMetricSummary('temperature', { avg: 30 })] });
    rerender(<KpiTiles kpis={nextKpis} />);

    expect(screen.getByTestId('kpi-temperature')).toHaveAttribute('data-changed', 'true');
  });
});

describe('formatValue', () => {
  it('renders a dash for missing or NaN values', () => {
    expect(formatValue(undefined)).toBe('—');
    expect(formatValue(Number.NaN)).toBe('—');
    expect(formatValue(1.234)).toBe('1.2');
  });
});
