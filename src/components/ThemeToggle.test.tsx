import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ThemeToggle from './ThemeToggle';

describe('ThemeToggle', () => {
  it('shows "Light" and aria-pressed=true when the current theme is dark', () => {
    render(<ThemeToggle theme="dark" onToggle={() => {}} />);
    const button = screen.getByTestId('theme-toggle');
    expect(button).toHaveTextContent('Light');
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows "Dark" and aria-pressed=false when the current theme is light', () => {
    render(<ThemeToggle theme="light" onToggle={() => {}} />);
    const button = screen.getByTestId('theme-toggle');
    expect(button).toHaveTextContent('Dark');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onToggle exactly once when clicked', () => {
    const onToggle = vi.fn();
    render(<ThemeToggle theme="dark" onToggle={onToggle} />);
    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
