import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Skeleton from './Skeleton';

describe('Skeleton', () => {
  it('renders tile placeholders with the skeleton and skeleton-tile classes', () => {
    const { container } = render(<Skeleton variant="tile" label="Waiting for X" />);
    const tile = container.querySelector('.skeleton-tile');
    expect(tile).toBeInTheDocument();
    expect(tile).toHaveClass('skeleton');
  });

  it('renders exactly `count` placeholders', () => {
    const { container } = render(<Skeleton variant="tile" count={4} label="Waiting for X" />);
    expect(container.querySelectorAll('.skeleton-tile')).toHaveLength(4);
  });

  it('defaults to a single placeholder when count is omitted', () => {
    const { container } = render(<Skeleton variant="line" label="Waiting for X" />);
    expect(container.querySelectorAll('.skeleton-line')).toHaveLength(1);
  });

  it('exposes the label as the accessible name of the status region', () => {
    render(<Skeleton variant="chart" label="Waiting for X" />);
    expect(screen.getByRole('status', { name: 'Waiting for X' })).toBeInTheDocument();
    expect(screen.getByLabelText('Waiting for X')).toBeInTheDocument();
  });

  it('marks the container as busy', () => {
    render(<Skeleton variant="tile" label="Waiting for X" />);
    expect(screen.getByTestId('skeleton')).toHaveAttribute('aria-busy', 'true');
  });
});
