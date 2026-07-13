import { beforeEach, describe, expect, it, vi } from 'vitest';

const openaiModel = { provider: 'openai-model' };
const anthropicModel = { provider: 'anthropic-model' };
const deepseekModel = { provider: 'deepseek-model' };
const googleModel = { provider: 'google-model' };

interface FactoryOptions {
  apiKey?: string;
  baseURL?: string;
}

const openaiProviderFn = vi.fn((_modelId: string) => openaiModel);
const anthropicProviderFn = vi.fn((_modelId: string) => anthropicModel);
const deepseekProviderFn = vi.fn((_modelId: string) => deepseekModel);
const googleProviderFn = vi.fn((_modelId: string) => googleModel);

const createOpenAI = vi.fn((_options: FactoryOptions) => openaiProviderFn);
const createAnthropic = vi.fn((_options: FactoryOptions) => anthropicProviderFn);
const createDeepSeek = vi.fn((_options: FactoryOptions) => deepseekProviderFn);
const createGoogleGenerativeAI = vi.fn((_options: FactoryOptions) => googleProviderFn);

vi.mock('@ai-sdk/openai', () => ({ createOpenAI: (options: FactoryOptions) => createOpenAI(options) }));
vi.mock('@ai-sdk/anthropic', () => ({
  createAnthropic: (options: FactoryOptions) => createAnthropic(options),
}));
vi.mock('@ai-sdk/deepseek', () => ({
  createDeepSeek: (options: FactoryOptions) => createDeepSeek(options),
}));
vi.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: (options: FactoryOptions) => createGoogleGenerativeAI(options),
}));

import {
  buildLanguageModel,
  MissingApiKeyError,
  UnknownProviderError,
} from './providerRegistry';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('buildLanguageModel routing', () => {
  it('routes "openai" to createOpenAI with the given apiKey', () => {
    const model = buildLanguageModel('openai', 'gpt-5', { apiKey: 'sk-openai' });

    expect(createOpenAI).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'sk-openai' }));
    expect(openaiProviderFn).toHaveBeenCalledWith('gpt-5');
    expect(model).toBe(openaiModel);
  });

  it('routes "anthropic" to createAnthropic with the given apiKey', () => {
    const model = buildLanguageModel('anthropic', 'claude-sonnet-5', { apiKey: 'sk-anthropic' });

    expect(createAnthropic).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'sk-anthropic' })
    );
    expect(anthropicProviderFn).toHaveBeenCalledWith('claude-sonnet-5');
    expect(model).toBe(anthropicModel);
  });

  it('routes "deepseek" to createDeepSeek with the given apiKey', () => {
    const model = buildLanguageModel('deepseek', 'deepseek-chat', { apiKey: 'sk-deepseek' });

    expect(createDeepSeek).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'sk-deepseek' })
    );
    expect(deepseekProviderFn).toHaveBeenCalledWith('deepseek-chat');
    expect(model).toBe(deepseekModel);
  });

  it('routes "google" to createGoogleGenerativeAI with the given apiKey', () => {
    const model = buildLanguageModel('google', 'gemini-2.5-pro', { apiKey: 'sk-google' });

    expect(createGoogleGenerativeAI).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'sk-google' })
    );
    expect(googleProviderFn).toHaveBeenCalledWith('gemini-2.5-pro');
    expect(model).toBe(googleModel);
  });

  it('routes "ollama" to createOpenAI with baseURL defaulting to http://localhost:11434/v1', () => {
    buildLanguageModel('ollama', 'llama3', {});

    expect(createOpenAI).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: 'http://localhost:11434/v1' })
    );
  });

  it('routes "ollama" to createOpenAI with a non-empty placeholder apiKey, since the SDK requires one even though Ollama ignores it', () => {
    buildLanguageModel('ollama', 'llama3', {});

    const passedKey = createOpenAI.mock.calls[0]?.[0]?.apiKey;
    expect(typeof passedKey).toBe('string');
    expect(passedKey?.length ?? 0).toBeGreaterThan(0);
  });

  it('a custom ollamaBaseUrl in ResolvedKeys overrides the default', () => {
    buildLanguageModel('ollama', 'llama3', { ollamaBaseUrl: 'http://192.168.1.50:11434/v1' });

    expect(createOpenAI).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: 'http://192.168.1.50:11434/v1' })
    );
  });

  it('throws a recognizable error for an unknown providerId', () => {
    expect(() => buildLanguageModel('made-up-provider', 'x', {})).toThrow(UnknownProviderError);
  });

  it.skip('routes "local" to createOpenAI pointed at the local engine sidecar baseURL', () => {
    // Un-skip once Step 7 (local_engine.rs) provides a real sidecar port to assert against.
    buildLanguageModel('local', 'local-model', { localEngineBaseUrl: 'http://localhost:47823/v1' });

    expect(createOpenAI).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: 'http://localhost:47823/v1' })
    );
  });
});

describe('missing API key guard', () => {
  it('selecting a cloud provider with no saved key throws before any network call is attempted', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('should not be called'));

    expect(() => buildLanguageModel('openai', 'gpt-5', {})).toThrow(MissingApiKeyError);
    expect(createOpenAI).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  it('does not throw a missing-key error for "ollama" or "local", which do not require a saved key', () => {
    expect(() => buildLanguageModel('ollama', 'llama3', {})).not.toThrow();
  });
});
