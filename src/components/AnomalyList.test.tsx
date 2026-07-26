import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BASE_TS, makeAnomaly, makeReading } from '../test-utils/fixtures';
import AnomalyList, { DEFAULT_ANOMALY_CAP, formatDetectedAt } from './AnomalyList';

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
});

describe('formatDetectedAt', () => {
  it('formats detection time as a clock time', () => {
    expect(formatDetectedAt(BASE_TS)).toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });
});
