import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from './ThemeToggle';

describe('ThemeToggle', () => {
  it('renders three options: Light, Dark, System', () => {
    render(<ThemeToggle preference="system" setThemePreference={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Light' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'System' })).toBeInTheDocument();
  });

  it('clicking Dark calls setThemePreference("dark")', async () => {
    const setThemePreference = vi.fn();
    const user = userEvent.setup();
    render(
      <ThemeToggle preference="system" setThemePreference={setThemePreference} />
    );

    await user.click(screen.getByRole('button', { name: 'Dark' }));

    expect(setThemePreference).toHaveBeenCalledWith('dark');
  });

  it('the active preference has aria-pressed="true", others aria-pressed="false"', () => {
    render(<ThemeToggle preference="dark" setThemePreference={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('is operable via keyboard: Tab focuses an option, Enter selects it', async () => {
    const setThemePreference = vi.fn();
    const user = userEvent.setup();
    render(
      <ThemeToggle preference="system" setThemePreference={setThemePreference} />
    );

    await user.tab(); // Light
    await user.tab(); // Dark
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(setThemePreference).toHaveBeenCalledWith('dark');
  });
});
