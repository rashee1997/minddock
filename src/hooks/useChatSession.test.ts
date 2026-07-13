import type { LanguageModelV3StreamPart, LanguageModelV3Usage } from '@ai-sdk/provider';
import { act, renderHook, waitFor } from '@testing-library/react';
import { simulateReadableStream } from 'ai';
import { MockLanguageModelV3 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { useChatSession } from './useChatSession';

function modelWithChunks(chunks: LanguageModelV3StreamPart[]) {
  return new MockLanguageModelV3({
    doStream: async () => ({
      stream: simulateReadableStream({ chunks }),
    }),
  });
}

const USAGE: LanguageModelV3Usage = {
  inputTokens: { total: 1, noCache: undefined, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

const FINISH_REASON = { unified: 'stop', raw: undefined } as const;

describe('useChatSession', () => {
  it('accumulates streamed text-delta chunks into a growing assistant message', async () => {
    const model = modelWithChunks([
      { type: 'text-start', id: 't1' },
      { type: 'text-delta', id: 't1', delta: 'Hello' },
      { type: 'text-delta', id: 't1', delta: ', world!' },
      { type: 'text-end', id: 't1' },
      { type: 'finish', finishReason: FINISH_REASON, usage: USAGE },
    ]);

    const { result } = renderHook(() => useChatSession({ model }));

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    const assistantMessage = result.current.messages.at(-1);
    expect(assistantMessage?.role).toBe('assistant');
    expect(assistantMessage?.text).toBe('Hello, world!');
    expect(assistantMessage?.status).toBe('done');
  });

  it('a reasoning-type stream part is exposed as a distinct field from the final text, not concatenated into it', async () => {
    const model = modelWithChunks([
      { type: 'reasoning-start', id: 'r1' },
      { type: 'reasoning-delta', id: 'r1', delta: 'thinking...' },
      { type: 'reasoning-end', id: 'r1' },
      { type: 'text-start', id: 't1' },
      { type: 'text-delta', id: 't1', delta: 'answer' },
      { type: 'text-end', id: 't1' },
      { type: 'finish', finishReason: FINISH_REASON, usage: USAGE },
    ]);

    const { result } = renderHook(() => useChatSession({ model }));

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    const assistantMessage = result.current.messages.at(-1);
    expect(assistantMessage?.text).toBe('answer');
    expect(assistantMessage?.reasoning).toBe('thinking...');
  });

  it('stop() aborts an in-flight stream without throwing or corrupting the partial message', async () => {
    let releaseSecondChunk: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseSecondChunk = resolve;
    });

    const model = new MockLanguageModelV3({
      doStream: async () => ({
        stream: new ReadableStream<LanguageModelV3StreamPart>({
          async start(controller) {
            controller.enqueue({ type: 'text-start', id: 't1' });
            controller.enqueue({ type: 'text-delta', id: 't1', delta: 'a' });
            await gate;
            try {
              controller.enqueue({ type: 'text-delta', id: 't1', delta: 'b' });
              controller.enqueue({ type: 'text-end', id: 't1' });
              controller.enqueue({ type: 'finish', finishReason: FINISH_REASON, usage: USAGE });
              controller.close();
            } catch {
              // the stream may already be torn down by the abort; nothing left to do
            }
          },
        }),
      }),
    });

    const { result } = renderHook(() => useChatSession({ model }));

    let sendPromise!: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage('hi');
    });

    await waitFor(() => {
      expect(result.current.messages.at(-1)?.text).toBe('a');
    });

    act(() => {
      result.current.stop();
    });

    await act(async () => {
      releaseSecondChunk();
      await sendPromise;
    });

    expect(result.current.error).toBeNull();
    const assistantMessage = result.current.messages.at(-1);
    expect(assistantMessage?.text).toBe('a');
    expect(assistantMessage?.status).not.toBe('error');
  });

  it('regenerate() re-sends the last user message and replaces the previous assistant response, not appends a second one', async () => {
    let callCount = 0;
    const model = new MockLanguageModelV3({
      doStream: async () => {
        callCount += 1;
        const delta = callCount === 1 ? 'first answer' : 'second answer';
        return {
          stream: simulateReadableStream<LanguageModelV3StreamPart>({
            chunks: [
              { type: 'text-start', id: 't1' },
              { type: 'text-delta', id: 't1', delta },
              { type: 'text-end', id: 't1' },
              { type: 'finish', finishReason: FINISH_REASON, usage: USAGE },
            ],
          }),
        };
      },
    });

    const { result } = renderHook(() => useChatSession({ model }));

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages.at(-1)?.text).toBe('first answer');

    await act(async () => {
      await result.current.regenerate();
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages.at(-1)?.text).toBe('second answer');
    expect(callCount).toBe(2);
  });

  it('onFinish persists the completed message via chatRepository exactly once', async () => {
    const model = modelWithChunks([
      { type: 'text-start', id: 't1' },
      { type: 'text-delta', id: 't1', delta: 'hi there' },
      { type: 'text-end', id: 't1' },
      { type: 'finish', finishReason: FINISH_REASON, usage: USAGE },
    ]);
    const save = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() => useChatSession({ model, chatRepository: { save } }));

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toMatchObject({
      role: 'assistant',
      text: 'hi there',
      status: 'done',
    });
  });

  it('a stream error (mock doStream throwing) surfaces a catchable error state, not an unhandled rejection', async () => {
    const model = new MockLanguageModelV3({
      doStream: async () => {
        throw new Error('boom');
      },
    });

    const { result } = renderHook(() => useChatSession({ model }));

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('boom');
    expect(result.current.messages.at(-1)?.status).toBe('error');
  });
});
