import { ChatInput } from '../ChatInput/ChatInput';
import { EmptyState } from '../EmptyState/EmptyState';
import { ErrorToast } from '../Toast/ErrorToast';
import { useActiveChatSession } from '../../hooks/useActiveChatSession';
import { useErrorToast } from '../../hooks/useErrorToast';

export function ChatWindow() {
  const { messages, sendMessage, regenerate, error, routingError, isReady } =
    useActiveChatSession();
  const { toast, dismiss } = useErrorToast(routingError ?? error);

  return (
    <div data-testid="chat-window">
      <ErrorToast toast={toast} onDismiss={dismiss} />
      {messages.length === 0 ? (
        <EmptyState onSelectPrompt={(prompt) => void sendMessage(prompt)} />
      ) : (
        <ul>
          {messages.map((message) => (
            <li key={message.id}>
              <span>{message.text}</span>
              {message.status === 'error' && (
                <button type="button" onClick={() => void regenerate()}>
                  Retry
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ChatInput onSubmit={(text) => void sendMessage(text)} disabled={!isReady} />
    </div>
  );
}
