import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASE_TS, makeDevice } from '../test-utils/fixtures';
import DeviceHealthGrid, { formatAge } from './DeviceHealthGrid';

const fleet = [
  makeDevice({ deviceId: 'dev-north-1', siteId: 'site-north', status: 'online', lastSeenTs: BASE_TS }),
  makeDevice({
    deviceId: 'dev-central-1',
    siteId: 'site-central',
    status: 'stale',
    lastSeenTs: BASE_TS - 12_000,
  }),
  makeDevice({
    deviceId: 'dev-south-1',
    siteId: 'site-south',
    status: 'offline',
    lastSeenTs: BASE_TS - 95_000,
  }),
];

describe('DeviceHealthGrid', () => {
  it('renders each of the three statuses as reported by the API', () => {
    render(<DeviceHealthGrid devices={fleet} now={BASE_TS} />);
    expect(screen.getByTestId('status-dev-north-1')).toHaveTextContent('online');
    expect(screen.getByTestId('status-dev-central-1')).toHaveTextContent('stale');
    expect(screen.getByTestId('status-dev-south-1')).toHaveTextContent('offline');
  });

  it('groups devices under their site', () => {
    const devices = [
      ...fleet,
      makeDevice({ deviceId: 'dev-north-2', siteId: 'site-north', status: 'online' }),
    ];
    render(<DeviceHealthGrid devices={devices} now={BASE_TS} />);

    const north = within(screen.getByTestId('site-site-north'));
    expect(north.getByTestId('device-dev-north-1')).toBeInTheDocument();
    expect(north.getByTestId('device-dev-north-2')).toBeInTheDocument();
    expect(north.queryByTestId('device-dev-south-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('site-site-south')).toBeInTheDocument();
  });

  it('shows how long ago each device was last seen', () => {
    render(<DeviceHealthGrid devices={fleet} now={BASE_TS} />);
    expect(within(screen.getByTestId('device-dev-north-1')).getByText('0s ago')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('device-dev-central-1')).getByText('12s ago'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('device-dev-south-1')).getByText('1m 35s ago'),
    ).toBeInTheDocument();
  });

  it('counts the fleet in the heading and shows a skeleton for an empty fleet', () => {
    const { rerender } = render(<DeviceHealthGrid devices={fleet} now={BASE_TS} />);
    expect(screen.getByText('Device Health (3)')).toBeInTheDocument();

    rerender(<DeviceHealthGrid devices={[]} now={BASE_TS} />);
    expect(screen.getByRole('status', { name: /waiting for device health/i })).toBeInTheDocument();
  });

  it('defaults "now" to the current clock', () => {
    render(<DeviceHealthGrid devices={[makeDevice({ lastSeenTs: Date.now() })]} />);
    expect(screen.getByText('0s ago')).toBeInTheDocument();
  });

  describe('status-change pulse (motion enabled)', () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
      window.matchMedia = vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      });
    });

    afterEach(() => {
      if (originalMatchMedia === undefined) {
        // @ts-expect-error - restoring the jsdom-default absence of matchMedia
        delete window.matchMedia;
      } else {
        window.matchMedia = originalMatchMedia;
      }
    });

    it('flags data-status-changed when a device transitions status', () => {
      const { rerender } = render(<DeviceHealthGrid devices={fleet} now={BASE_TS} />);
      expect(screen.getByTestId('device-dev-north-1')).not.toHaveAttribute('data-status-changed');

      const updated = fleet.map((device) =>
        device.deviceId === 'dev-north-1' ? { ...device, status: 'offline' as const } : device,
      );
      act(() => {
        rerender(<DeviceHealthGrid devices={updated} now={BASE_TS} />);
      });

      expect(screen.getByTestId('device-dev-north-1')).toHaveAttribute('data-status-changed', 'true');
    });

    it('never pulses on first paint', () => {
      render(<DeviceHealthGrid devices={fleet} now={BASE_TS} />);
      expect(screen.getByTestId('device-dev-north-1')).not.toHaveAttribute('data-status-changed');
      expect(screen.getByTestId('device-dev-central-1')).not.toHaveAttribute('data-status-changed');
      expect(screen.getByTestId('device-dev-south-1')).not.toHaveAttribute('data-status-changed');
    });

    it('never pulses a newly-appearing device, nor falsely flags unrelated existing devices', () => {
      const { rerender } = render(<DeviceHealthGrid devices={fleet} now={BASE_TS} />);

      const withNewDevice = [
        ...fleet,
        makeDevice({ deviceId: 'dev-north-2', siteId: 'site-north', status: 'online' }),
      ];
      act(() => {
        rerender(<DeviceHealthGrid devices={withNewDevice} now={BASE_TS} />);
      });

      expect(screen.getByTestId('device-dev-north-2')).not.toHaveAttribute('data-status-changed');
      expect(screen.getByTestId('device-dev-north-1')).not.toHaveAttribute('data-status-changed');
      expect(screen.getByTestId('device-dev-central-1')).not.toHaveAttribute('data-status-changed');
      expect(screen.getByTestId('device-dev-south-1')).not.toHaveAttribute('data-status-changed');
    });
  });
});

describe('formatAge', () => {
  it('never reports a negative age for a clock skew', () => {
    expect(formatAge(BASE_TS + 5_000, BASE_TS)).toBe('0s ago');
  });
});
