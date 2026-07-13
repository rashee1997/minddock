import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorToast } from './ErrorToast';

describe('ErrorToast', () => {
  it('renders the message with role="alert"', () => {
    render(
      <ErrorToast toast={{ id: '1', kind: 'generic', message: 'Something broke' }} onDismiss={vi.fn()} />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Something broke');
  });

  it('calls onDismiss when the dismiss button is clicked', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <ErrorToast toast={{ id: '1', kind: 'generic', message: 'Something broke' }} onDismiss={onDismiss} />
    );

    await user.click(screen.getByRole('button', { name: /dismiss/i }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when toast is null', () => {
    const { container } = render(<ErrorToast toast={null} onDismiss={vi.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });
});
