import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '../../hooks/useChatSession';
import { MissingApiKeyError } from '../../lib/providerRegistry';
import { EngineUnreachableError } from '../../lib/engineConnection';

const sendMessage = vi.fn().mockResolvedValue(undefined);
const regenerate = vi.fn().mockResolvedValue(undefined);
const stop = vi.fn();

let sessionState: {
  messages: ChatMessage[];
  error: Error | null;
  routingError: Error | null;
  isReady: boolean;
};

vi.mock('../../hooks/useActiveChatSession', () => ({
  useActiveChatSession: () => ({
    messages: sessionState.messages,
    sendMessage,
    stop,
    regenerate,
    error: sessionState.error,
    routingError: sessionState.routingError,
    isReady: sessionState.isReady,
  }),
}));

const { ChatWindow } = await import('./ChatWindow');

beforeEach(() => {
  sessionState = { messages: [], error: null, routingError: null, isReady: true };
  sendMessage.mockClear();
  regenerate.mockClear();
});

describe('ChatWindow', () => {
  it('renders the empty state when there are no messages', () => {
    render(<ChatWindow />);

    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
  });

  it('does not render the empty state once there is at least one message', () => {
    sessionState.messages = [{ id: '1', role: 'user', text: 'hi', status: 'done' }];
    render(<ChatWindow />);

    expect(screen.queryByTestId('empty-state')).not.toBeInTheDocument();
  });

  it('clicking a suggested prompt chip submits through the same sendMessage ChatInput uses', async () => {
    const user = userEvent.setup();
    render(<ChatWindow />);

    const [firstChip] = screen.getAllByTestId('empty-state')[0].querySelectorAll('button');
    await user.click(firstChip);

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith(firstChip.textContent);
  });

  it('shows a missing-key toast distinct from a generic failure', () => {
    sessionState.routingError = new MissingApiKeyError('openai');
    render(<ChatWindow />);

    expect(screen.getByRole('alert')).toHaveTextContent(/api key/i);
  });

  it('shows an engine-unreachable toast distinct from the missing-key toast', () => {
    sessionState.routingError = new EngineUnreachableError('http://localhost:11434/v1');
    render(<ChatWindow />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/engine/i);
    expect(alert).not.toHaveTextContent(/api key/i);
  });

  it('shows a Retry button on a message with status "error"', () => {
    sessionState.messages = [
      { id: '1', role: 'user', text: 'hi', status: 'done' },
      { id: '2', role: 'assistant', text: '', status: 'error' },
    ];
    render(<ChatWindow />);

    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('clicking Retry calls regenerate(), not sendMessage()', async () => {
    const user = userEvent.setup();
    sessionState.messages = [
      { id: '1', role: 'user', text: 'hi', status: 'done' },
      { id: '2', role: 'assistant', text: '', status: 'error' },
    ];
    render(<ChatWindow />);

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(regenerate).toHaveBeenCalledTimes(1);
    expect(sendMessage).not.toHaveBeenCalled();
  });
});
