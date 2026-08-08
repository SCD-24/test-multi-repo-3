import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BASE_TS, makeAnomaly, makeReading } from '../test-utils/fixtures';
import AnomalyList, { DEFAULT_ANOMALY_CAP, formatDetectedAt } from './AnomalyList';

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

function stubMotionAware() {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function anomalyAt(index: number, detectedTs: number) {
  return makeAnomaly({
    reading: makeReading({ id: `r-${index}`, deviceId: `dev-north-${index}`, value: 90 + index }),
    zScore: 4 + index,
    detectedTs,
  });
}

describe('AnomalyList', () => {
  it('shows an empty state when nothing has been detected', () => {
    render(<AnomalyList anomalies={[]} />);
    expect(screen.getByText(/no anomalies detected/i)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders device, metric, value and z-score for each anomaly', () => {
    render(<AnomalyList anomalies={[anomalyAt(1, BASE_TS)]} />);
    const row = within(screen.getByTestId('anomaly-r-1'));
    expect(row.getByText('dev-north-1')).toBeInTheDocument();
    expect(row.getByText('Temperature')).toBeInTheDocument();
    expect(row.getByText('91 C')).toBeInTheDocument();
    expect(row.getByText('z=5.00')).toBeInTheDocument();
  });

  it('orders most recent first regardless of input order', () => {
    render(
      <AnomalyList
        anomalies={[
          anomalyAt(1, BASE_TS),
          anomalyAt(3, BASE_TS + 20_000),
          anomalyAt(2, BASE_TS + 10_000),
        ]}
      />,
    );
    const ids = screen.getAllByRole('listitem').map((item) => item.getAttribute('data-testid'));
    expect(ids).toEqual(['anomaly-r-3', 'anomaly-r-2', 'anomaly-r-1']);
  });

  it('caps the number of rows while still reporting the true total', () => {
    const anomalies = Array.from({ length: 8 }, (_unused, index) =>
      anomalyAt(index, BASE_TS + index * 1_000),
    );
    render(<AnomalyList anomalies={anomalies} cap={3} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Anomalies (8)')).toBeInTheDocument();
    expect(screen.getByTestId('anomaly-r-7')).toBeInTheDocument();
    expect(screen.queryByTestId('anomaly-r-0')).not.toBeInTheDocument();
  });

  it('defaults the cap to 20', () => {
    const anomalies = Array.from({ length: 25 }, (_unused, index) =>
      anomalyAt(index, BASE_TS + index * 1_000),
    );
    render(<AnomalyList anomalies={anomalies} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(DEFAULT_ANOMALY_CAP);
  });

  it('does not mark any row as entering on the very first render', () => {
    stubMotionAware();
    render(<AnomalyList anomalies={[anomalyAt(1, BASE_TS), anomalyAt(2, BASE_TS + 1_000)]} />);
    for (const item of screen.getAllByRole('listitem')) {
      expect(item).not.toHaveAttribute('data-enter');
    }
  });

  it('marks only a newly appended row as entering on rerender', () => {
    stubMotionAware();
    const { rerender } = render(<AnomalyList anomalies={[anomalyAt(1, BASE_TS)]} />);
    rerender(<AnomalyList anomalies={[anomalyAt(1, BASE_TS), anomalyAt(2, BASE_TS + 1_000)]} />);
    expect(screen.getByTestId('anomaly-r-2')).toHaveAttribute('data-enter', 'true');
    expect(screen.getByTestId('anomaly-r-1')).not.toHaveAttribute('data-enter');
  });

  it('renders the real empty state text when hasLoaded is true', () => {
    render(<AnomalyList anomalies={[]} hasLoaded />);
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
    expect(screen.getByText(/no anomalies detected/i)).toBeInTheDocument();
  });

  it('renders the skeleton loading state when hasLoaded is false', () => {
    render(<AnomalyList anomalies={[]} hasLoaded={false} />);
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  });

  it('does not mark a new row as entering under reduced motion', () => {
    const { rerender } = render(<AnomalyList anomalies={[anomalyAt(1, BASE_TS)]} />);
    rerender(<AnomalyList anomalies={[anomalyAt(1, BASE_TS), anomalyAt(2, BASE_TS + 1_000)]} />);
    const newRow = screen.getByTestId('anomaly-r-2');
    expect(newRow).toBeInTheDocument();
    expect(newRow).not.toHaveAttribute('data-enter');
  });
});

describe('formatDetectedAt', () => {
  it('formats detection time as a clock time', () => {
    expect(formatDetectedAt(BASE_TS)).toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });
});
