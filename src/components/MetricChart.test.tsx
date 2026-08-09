import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SeriesPoint } from '../state/rollingSeries';
import { BASE_TS } from '../test-utils/fixtures';
import MetricChart, { formatWindowStart } from './MetricChart';

function points(count: number): SeriesPoint[] {
  return Array.from({ length: count }, (_unused, index) => ({
    windowStart: BASE_TS + index * 10_000,
    avg: 22 + index,
    min: 20,
    max: 25,
    p95: 24,
    count: 6,
  }));
}

describe('MetricChart', () => {
  it('shows the waiting state while the series is still empty', () => {
    render(<MetricChart metric="temperature" points={[]} width={400} />);
    expect(screen.getByRole('status', { name: /waiting for temperature data/i })).toBeInTheDocument();
    expect(screen.queryByTestId('chart-temperature')).not.toBeInTheDocument();
  });

  it('labels the panel with the metric and its unit', () => {
    render(<MetricChart metric="humidity" points={points(2)} width={400} />);
    expect(screen.getByRole('region', { name: /humidity chart/i })).toBeInTheDocument();
    expect(screen.getByText('Humidity (%)')).toBeInTheDocument();
  });

  it('renders a line with one dot per point once data arrives', () => {
    const { container } = render(
      <MetricChart metric="temperature" points={points(3)} width={400} height={200} />,
    );
    expect(screen.getByTestId('chart-temperature')).toHaveAttribute('data-points', '3');
    expect(container.querySelector('.recharts-line-curve')).not.toBeNull();
    expect(container.querySelectorAll('.recharts-line-dot')).toHaveLength(3);
  });

  it('wires the chart strokes to the theme tokens, not hard-coded colours', () => {
    const { container } = render(
      <MetricChart metric="temperature" points={points(3)} width={400} height={200} />,
    );
    expect(container.querySelector('.recharts-line-curve')).toHaveAttribute(
      'stroke',
      'var(--chart-line)',
    );
    expect(container.querySelector('.recharts-cartesian-grid')).toBeInTheDocument();
  });

  it('renders more dots as the series grows', () => {
    const { container, rerender } = render(
      <MetricChart metric="power_draw" points={points(2)} width={400} />,
    );
    expect(container.querySelectorAll('.recharts-line-dot')).toHaveLength(2);

    rerender(<MetricChart metric="power_draw" points={points(5)} width={400} />);
    expect(container.querySelectorAll('.recharts-line-dot')).toHaveLength(5);
    expect(screen.getByTestId('chart-power_draw')).toHaveAttribute('data-points', '5');
  });

  it('renders all dots synchronously with no animation delay on the fixed-width deterministic path', () => {
    // width is set, so isAnimationActive is forced false regardless of reduced-motion
    // preference: all dots/line must be present immediately after render, with no
    // fake-timer advance or act() wait needed. This is also a direct proof that
    // animation is off for the deterministic test path.
    const { container } = render(
      <MetricChart metric="temperature" points={points(4)} width={400} height={200} />,
    );
    expect(container.querySelectorAll('.recharts-line-dot')).toHaveLength(4);
    expect(container.querySelector('.recharts-line-curve')).not.toBeNull();
  });
});

describe('formatWindowStart', () => {
  it('formats a window start as a clock time', () => {
    expect(formatWindowStart(BASE_TS)).toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });
});
