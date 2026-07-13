import { useEffect, useState } from 'react';
import { DEFAULT_OLLAMA_BASE_URL } from '../../lib/providerRegistry';

export interface ModelInfo {
  id: string;
  label: string;
}

export interface ProviderGroup {
  provider: string;
  label: string;
  models: ModelInfo[];
}

const STATIC_CATALOG: ProviderGroup[] = [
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
    provider: 'deepseek',
    label: 'DeepSeek',
    models: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat' },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner' },
    ],
  },
  {
    provider: 'google',
    label: 'Google',
    models: [{ id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' }],
  },
];

const STATIC_MODEL_IDS = new Set(STATIC_CATALOG.flatMap((group) => group.models.map((m) => m.id)));

async function fetchLocalModels(ollamaBaseUrl: string): Promise<ModelInfo[]> {
  const response = await fetch(`${ollamaBaseUrl}/models`);
  if (!response.ok) {
    throw new Error(`Ollama responded with status ${response.status}`);
  }
  const body: { data?: Array<{ id: string }> } = await response.json();
  return (body.data ?? [])
    .filter((model) => !STATIC_MODEL_IDS.has(model.id))
    .map((model) => ({ id: model.id, label: model.id }));
}

export function useModelRegistry(ollamaBaseUrl: string = DEFAULT_OLLAMA_BASE_URL): ProviderGroup[] {
  const [localModels, setLocalModels] = useState<ModelInfo[]>([]);

  useEffect(() => {
    let cancelled = false;

    fetchLocalModels(ollamaBaseUrl)
      .then((models) => {
        if (!cancelled) setLocalModels(models);
      })
      .catch(() => {
        if (!cancelled) setLocalModels([]);
      });

    return () => {
      cancelled = true;
    };
  }, [ollamaBaseUrl]);

  return [...STATIC_CATALOG, { provider: 'local', label: 'Local', models: localModels }];
}
