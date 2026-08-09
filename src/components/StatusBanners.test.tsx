import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StatusBanners from './StatusBanners';

describe('StatusBanners', () => {
  it('renders nothing when the stream is live and the API is current', () => {
    const { container } = render(<StatusBanners stale={false} connectionState="live" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows only the API-stale banner when the API lost the generator', () => {
    render(<StatusBanners stale connectionState="live" />);
    expect(screen.getByTestId('banner-api-stale')).toHaveTextContent(/data may be behind/i);
    expect(screen.queryByTestId('banner-ui-disconnected')).not.toBeInTheDocument();
  });

  it('shows only the UI-disconnected banner when this UI lost the API', () => {
    render(<StatusBanners stale={false} connectionState="disconnected" />);
    expect(screen.getByTestId('banner-ui-disconnected')).toHaveTextContent(/reconnecting/i);
    expect(screen.queryByTestId('banner-api-stale')).not.toBeInTheDocument();
  });

  it('shows both banners when both conditions hold at once', () => {
    render(<StatusBanners stale connectionState="disconnected" />);
    expect(screen.getByTestId('banner-api-stale')).toBeInTheDocument();
    expect(screen.getByTestId('banner-ui-disconnected')).toBeInTheDocument();
  });

  it('does not treat "connecting" as disconnected', () => {
    const { container } = render(<StatusBanners stale={false} connectionState="connecting" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('gives the two banners distinct styling and roles', () => {
    render(<StatusBanners stale connectionState="disconnected" />);
    expect(screen.getByTestId('banner-api-stale')).toHaveClass('banner-api-stale');
    expect(screen.getByTestId('banner-ui-disconnected')).toHaveClass('banner-ui-disconnected');
    expect(screen.getByRole('alert')).toHaveAttribute('data-testid', 'banner-ui-disconnected');
    expect(screen.getByRole('status')).toHaveAttribute('data-testid', 'banner-api-stale');
  });

  describe('presence animation (motion enabled)', () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
      vi.useFakeTimers();
      window.matchMedia = vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      });
    });

    afterEach(() => {
      vi.useRealTimers();
      if (originalMatchMedia === undefined) {
        // @ts-expect-error - restoring the jsdom-default absence of matchMedia
        delete window.matchMedia;
      } else {
        window.matchMedia = originalMatchMedia;
      }
    });

    it('mounts the stale banner on the same render it becomes visible, with no delay', () => {
      const { rerender } = render(<StatusBanners stale={false} connectionState="live" />);
      expect(screen.queryByTestId('banner-api-stale')).not.toBeInTheDocument();

      act(() => {
        rerender(<StatusBanners stale connectionState="live" />);
      });

      const banner = screen.getByTestId('banner-api-stale');
      expect(banner).toBeInTheDocument();
      expect(['entering', 'entered']).toContain(banner.getAttribute('data-presence'));
    });

    it('lingers the stale banner while exiting, then removes it after the presence duration', () => {
      const { rerender } = render(<StatusBanners stale connectionState="live" />);
      expect(screen.getByTestId('banner-api-stale')).toBeInTheDocument();

      act(() => {
        rerender(<StatusBanners stale={false} connectionState="live" />);
      });

      const exitingBanner = screen.getByTestId('banner-api-stale');
      expect(exitingBanner).toHaveAttribute('data-presence', 'exiting');

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(screen.queryByTestId('banner-api-stale')).not.toBeInTheDocument();
    });

    it('animates the two banners independently', () => {
      const { rerender } = render(<StatusBanners stale connectionState="disconnected" />);
      expect(screen.getByTestId('banner-api-stale')).toBeInTheDocument();
      expect(screen.getByTestId('banner-ui-disconnected')).toBeInTheDocument();

      // Clear the stale condition only; the disconnected banner must be unaffected.
      act(() => {
        rerender(<StatusBanners stale={false} connectionState="disconnected" />);
      });

      expect(screen.getByTestId('banner-api-stale')).toHaveAttribute('data-presence', 'exiting');
      expect(screen.getByTestId('banner-ui-disconnected')).toHaveAttribute('data-presence', 'entered');

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(screen.queryByTestId('banner-api-stale')).not.toBeInTheDocument();
      expect(screen.getByTestId('banner-ui-disconnected')).toBeInTheDocument();
      expect(screen.getByTestId('banner-ui-disconnected')).toHaveAttribute('data-presence', 'entered');
    });

    it('shows the role="alert" disconnected banner synchronously, never delayed', () => {
      const { rerender } = render(<StatusBanners stale={false} connectionState="live" />);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      act(() => {
        rerender(<StatusBanners stale={false} connectionState="disconnected" />);
      });

      const alertBanner = screen.getByRole('alert');
      expect(alertBanner).toHaveAttribute('data-testid', 'banner-ui-disconnected');
      expect(['entering', 'entered']).toContain(alertBanner.getAttribute('data-presence'));
    });
  });
});
