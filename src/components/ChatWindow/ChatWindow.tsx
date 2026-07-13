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
    <div data-testid="chat-window" className="flex min-h-0 flex-1 flex-col">
      <ErrorToast toast={toast} onDismiss={dismiss} />
      {messages.length === 0 ? (
        <EmptyState onSelectPrompt={(prompt) => void sendMessage(prompt)} />
      ) : (
        <ul className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 overflow-y-auto p-6">
          {messages.map((message) => (
            <li
              key={message.id}
              className={`flex flex-col gap-1 ${
                message.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <span
                className={`max-w-[85%] whitespace-pre-wrap rounded-md px-3.5 py-2.5 text-sm ${
                  message.role === 'user'
                    ? 'bg-accent text-accent-fg'
                    : 'bg-bg-secondary text-text-primary'
                }`}
              >
                {message.text}
              </span>
              {message.status === 'error' && (
                <button
                  type="button"
                  onClick={() => void regenerate()}
                  className="rounded-md border border-border-subtle px-2.5 py-1 text-xs text-text-secondary hover:bg-bg-elevated hover:text-text-primary"
                >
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
