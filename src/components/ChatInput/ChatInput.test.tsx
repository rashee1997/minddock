import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChatInput } from './ChatInput';

describe('ChatInput', () => {
  it('submits the typed text via onSubmit and clears the field', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ChatInput onSubmit={onSubmit} disabled={false} />);

    const textbox = screen.getByRole('textbox');
    await user.type(textbox, 'hello there{Enter}');

    expect(onSubmit).toHaveBeenCalledWith('hello there');
    expect(textbox).toHaveValue('');
  });

  it('does not submit an empty or whitespace-only message', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ChatInput onSubmit={onSubmit} disabled={false} />);

    await user.type(screen.getByRole('textbox'), '   {Enter}');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables the input and submit button when disabled is true', () => {
    render(<ChatInput onSubmit={vi.fn()} disabled />);

    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });
});
