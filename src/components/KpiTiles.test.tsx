import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeKpis } from '../test-utils/fixtures';
import KpiTiles, { formatValue } from './KpiTiles';

describe('KpiTiles', () => {
  it('shows a waiting state before the first frame', () => {
    render(<KpiTiles kpis={null} />);
    expect(screen.getByText(/waiting for first frame/i)).toBeInTheDocument();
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

  it('shows a placeholder for a metric the API has no stats for yet', () => {
    render(<KpiTiles kpis={makeKpis({ perMetric: {} })} />);
    const tile = within(screen.getByTestId('kpi-humidity'));
    expect(tile.getByText('— %')).toBeInTheDocument();
    expect(tile.getByText('0')).toBeInTheDocument();
  });
});

describe('formatValue', () => {
  it('renders a dash for missing or NaN values', () => {
    expect(formatValue(undefined)).toBe('—');
    expect(formatValue(Number.NaN)).toBe('—');
    expect(formatValue(1.234)).toBe('1.2');
  });
});
