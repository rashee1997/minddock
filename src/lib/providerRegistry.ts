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
