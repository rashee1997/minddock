import { streamText, type LanguageModel } from 'ai';
import { useCallback, useRef, useState } from 'react';
import type { ReasoningEffort } from '../lib/reasoningSupport';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reasoning?: string;
  status: 'streaming' | 'done' | 'error';
}

export interface ChatRepository {
  save: (message: ChatMessage) => Promise<void>;
}

export interface UseChatSessionOptions {
  model: LanguageModel;
  reasoning?: ReasoningEffort;
  chatRepository?: ChatRepository;
}

export interface UseChatSessionResult {
  messages: ChatMessage[];
  sendMessage: (text: string) => Promise<void>;
  stop: () => void;
  regenerate: () => Promise<void>;
  error: Error | null;
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

export function useChatSession({
  model,
  reasoning,
  chatRepository,
}: UseChatSessionOptions): UseChatSessionResult {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastUserMessageRef = useRef<string | null>(null);

  const patchMessage = useCallback((id: string, patch: Partial<ChatMessage>) => {
    setMessages((prev) =>
      prev.map((message) => (message.id === id ? { ...message, ...patch } : message))
    );
  }, []);

  const runStream = useCallback(
    async (userText: string, replaceLastAssistant = false) => {
      setError(null);
      const assistantId = crypto.randomUUID();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setMessages((prev) => {
        const base = replaceLastAssistant ? prev.slice(0, -1) : prev;
        return [
          ...base,
          { id: assistantId, role: 'assistant', text: '', reasoning: undefined, status: 'streaming' },
        ];
      });

      let text = '';
      let reasoningText = '';
      let streamError: unknown = null;
      let aborted = false;

      try {
        const result = streamText({
          model,
          messages: [{ role: 'user', content: userText }],
          reasoning,
          abortSignal: controller.signal,
        });

        for await (const part of result.fullStream) {
          switch (part.type) {
            case 'text-delta':
              text += part.text;
              patchMessage(assistantId, { text });
              break;
            case 'reasoning-delta':
              reasoningText += part.text;
              patchMessage(assistantId, { reasoning: reasoningText });
              break;
            case 'error':
              streamError = part.error;
              break;
            case 'abort':
              streamError = null;
              aborted = true;
              break;
            default:
              break;
          }
        }
      } catch (err) {
        streamError = err;
      }

      if (aborted) {
        patchMessage(assistantId, { status: 'done' });
        return;
      }

      if (streamError) {
        setError(toError(streamError));
        patchMessage(assistantId, { status: 'error' });
        return;
      }

      patchMessage(assistantId, { status: 'done' });
      await chatRepository?.save({
        id: assistantId,
        role: 'assistant',
        text,
        reasoning: reasoningText || undefined,
        status: 'done',
      });
    },
    [model, reasoning, chatRepository, patchMessage]
  );

  const sendMessage = useCallback(
    (text: string) => {
      lastUserMessageRef.current = text;
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'user', text, status: 'done' },
      ]);
      return runStream(text);
    },
    [runStream]
  );

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const regenerate = useCallback(() => {
    if (lastUserMessageRef.current === null) return Promise.resolve();
    return runStream(lastUserMessageRef.current, true);
  }, [runStream]);

  return { messages, sendMessage, stop, regenerate, error };
}
