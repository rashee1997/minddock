import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '../stores/uiStore';

const openaiModel = { provider: 'openai-model' };
const openaiProviderFn = vi.fn(() => openaiModel);
const createOpenAI = vi.fn((_options: unknown) => openaiProviderFn);
vi.mock('@ai-sdk/openai', () => ({ createOpenAI: (options: unknown) => createOpenAI(options) }));
vi.mock('@ai-sdk/anthropic', () => ({ createAnthropic: vi.fn(() => vi.fn()) }));
vi.mock('@ai-sdk/deepseek', () => ({ createDeepSeek: vi.fn(() => vi.fn()) }));
vi.mock('@ai-sdk/google', () => ({ createGoogleGenerativeAI: vi.fn(() => vi.fn()) }));

const keychainGet = vi.fn();
vi.mock('../lib/keychain', () => ({ keychain: { get: (p: string) => keychainGet(p) } }));

const getPersisted = vi.fn();
vi.mock('../lib/store', () => ({ getPersisted: (k: string) => getPersisted(k) }));

const checkEngineConnection = vi.fn();
vi.mock('../lib/engineConnection', async () => {
  const actual = await vi.importActual<typeof import('../lib/engineConnection')>(
    '../lib/engineConnection'
  );
  return { ...actual, checkEngineConnection: (url: string) => checkEngineConnection(url) };
});

const underlyingSendMessage = vi.fn().mockResolvedValue(undefined);
vi.mock('./useChatSession', () => ({
  useChatSession: vi.fn(() => ({
    messages: [],
    sendMessage: underlyingSendMessage,
    stop: vi.fn(),
    regenerate: vi.fn(),
    error: null,
  })),
}));

const { useActiveChatSession } = await import('./useActiveChatSession');
const { EngineUnreachableError } = await import('../lib/engineConnection');

beforeEach(() => {
  useUiStore.setState({ activeProvider: null, activeModel: null });
  keychainGet.mockReset().mockResolvedValue('sk-saved');
  getPersisted.mockReset().mockResolvedValue(null);
  checkEngineConnection.mockReset().mockResolvedValue(undefined);
  underlyingSendMessage.mockClear();
});

describe('useActiveChatSession', () => {
  it('resolves a cloud provider model using the saved API key and forwards sendMessage', async () => {
    useUiStore.setState({ activeProvider: 'openai', activeModel: 'gpt-5' });

    const { result } = renderHook(() => useActiveChatSession());

    await waitFor(() => expect(result.current.isReady).toBe(true));
    expect(keychainGet).toHaveBeenCalledWith('openai');
    expect(result.current.routingError).toBeNull();

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    expect(underlyingSendMessage).toHaveBeenCalledWith('hi');
  });

  it('surfaces a missing-key routing error and never calls the underlying sendMessage', async () => {
    keychainGet.mockResolvedValue(null);
    useUiStore.setState({ activeProvider: 'openai', activeModel: 'gpt-5' });

    const { result } = renderHook(() => useActiveChatSession());

    await waitFor(() => expect(result.current.routingError).not.toBeNull());
    expect(result.current.routingError?.name).toBe('MissingApiKeyError');
    expect(result.current.isReady).toBe(false);

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    expect(underlyingSendMessage).not.toHaveBeenCalled();
  });

  it('surfaces an engine-unreachable routing error for a local/ollama provider and never calls the underlying sendMessage', async () => {
    checkEngineConnection.mockRejectedValue(
      new EngineUnreachableError('http://localhost:11434/v1')
    );
    useUiStore.setState({ activeProvider: 'ollama', activeModel: 'llama-3' });

    const { result } = renderHook(() => useActiveChatSession());

    await waitFor(() => expect(result.current.routingError).not.toBeNull());
    expect(result.current.routingError?.name).toBe('EngineUnreachableError');
    expect(result.current.isReady).toBe(false);

    await act(async () => {
      await result.current.sendMessage('hi');
    });

    expect(underlyingSendMessage).not.toHaveBeenCalled();
  });
});
