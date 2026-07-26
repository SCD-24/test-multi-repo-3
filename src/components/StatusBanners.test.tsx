import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
