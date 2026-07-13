export interface ModelInfo {
  id: string;
  label: string;
}

export interface ProviderGroup {
  provider: string;
  label: string;
  models: ModelInfo[];
}

const STUB_REGISTRY: ProviderGroup[] = [
  {
    provider: 'anthropic',
    label: 'Anthropic',
    models: [
      { id: 'claude-sonnet-5', label: 'Claude Sonnet 5' },
      { id: 'claude-opus-4-8', label: 'Claude Opus 4.8' },
    ],
  },
  {
    provider: 'openai',
    label: 'OpenAI',
    models: [{ id: 'gpt-5', label: 'GPT-5' }],
  },
  {
    provider: 'local',
    label: 'Local',
    models: [{ id: 'llama-3', label: 'Llama 3' }],
  },
];

export function useModelRegistry(): ProviderGroup[] {
  return STUB_REGISTRY;
}
