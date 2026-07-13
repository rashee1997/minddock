import { createAnthropic } from '@ai-sdk/anthropic';
import { createDeepSeek } from '@ai-sdk/deepseek';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

export interface ProviderConfig {
  id: string;
  testUrl: string;
}

const PROVIDER_REGISTRY: Record<string, ProviderConfig> = {
  anthropic: { id: 'anthropic', testUrl: 'https://api.anthropic.com/v1/models' },
  openai: { id: 'openai', testUrl: 'https://api.openai.com/v1/models' },
};

/**
 * Falls back to the generic api.<provider>.com pattern for providers not
 * yet registered, so unknown/self-hosted providers still get a best-effort URL.
 */
export function getProviderTestUrl(provider: string): string {
  return PROVIDER_REGISTRY[provider]?.testUrl ?? `https://api.${provider}.com/v1/models`;
}

export interface ResolvedKeys {
  apiKey?: string;
  ollamaBaseUrl?: string;
  localEngineBaseUrl?: string;
}

export const DEFAULT_OLLAMA_BASE_URL = 'http://localhost:11434/v1';
const DEFAULT_LOCAL_ENGINE_BASE_URL = 'http://localhost:47823/v1';

// The OpenAI SDK requires a non-empty apiKey even though Ollama and the local
// engine sidecar ignore it entirely.
const OLLAMA_PLACEHOLDER_API_KEY = 'ollama';
const LOCAL_ENGINE_PLACEHOLDER_API_KEY = 'local-engine';

const CLOUD_PROVIDER_IDS = new Set(['openai', 'anthropic', 'deepseek', 'google']);

export class UnknownProviderError extends Error {
  constructor(providerId: string) {
    super(`Unknown provider: "${providerId}"`);
    this.name = 'UnknownProviderError';
  }
}

export class MissingApiKeyError extends Error {
  constructor(providerId: string) {
    super(`Missing API key for provider "${providerId}"`);
    this.name = 'MissingApiKeyError';
  }
}

export function buildLanguageModel(
  providerId: string,
  modelId: string,
  keys: ResolvedKeys = {}
): LanguageModel {
  if (CLOUD_PROVIDER_IDS.has(providerId) && !keys.apiKey) {
    throw new MissingApiKeyError(providerId);
  }

  switch (providerId) {
    case 'openai':
      return createOpenAI({ apiKey: keys.apiKey })(modelId);
    case 'anthropic':
      return createAnthropic({ apiKey: keys.apiKey })(modelId);
    case 'deepseek':
      return createDeepSeek({ apiKey: keys.apiKey })(modelId);
    case 'google':
      return createGoogleGenerativeAI({ apiKey: keys.apiKey })(modelId);
    case 'ollama':
      return createOpenAI({
        apiKey: OLLAMA_PLACEHOLDER_API_KEY,
        baseURL: keys.ollamaBaseUrl ?? DEFAULT_OLLAMA_BASE_URL,
      })(modelId);
    case 'local':
      return createOpenAI({
        apiKey: LOCAL_ENGINE_PLACEHOLDER_API_KEY,
        baseURL: keys.localEngineBaseUrl ?? DEFAULT_LOCAL_ENGINE_BASE_URL,
      })(modelId);
    default:
      throw new UnknownProviderError(providerId);
  }
}
