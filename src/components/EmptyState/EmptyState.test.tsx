import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('renders the centered wordmark and 4 suggested prompt chips', () => {
    render(<EmptyState onSelectPrompt={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'MindDock' })).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });

  it('clicking a suggested prompt chip calls onSelectPrompt with that prompt', async () => {
    const user = userEvent.setup();
    const onSelectPrompt = vi.fn();
    render(<EmptyState onSelectPrompt={onSelectPrompt} />);

    const [firstChip] = screen.getAllByRole('button');
    await user.click(firstChip);

    expect(onSelectPrompt).toHaveBeenCalledTimes(1);
    expect(onSelectPrompt).toHaveBeenCalledWith(firstChip.textContent);
  });
});
