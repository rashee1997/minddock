import type { LanguageModel } from 'ai';
import { useEffect, useState } from 'react';
import { checkEngineConnection } from '../lib/engineConnection';
import { keychain } from '../lib/keychain';
import { buildLanguageModel, DEFAULT_OLLAMA_BASE_URL } from '../lib/providerRegistry';
import type { ReasoningEffort } from '../lib/reasoningSupport';
import { getPersisted } from '../lib/store';
import { useUiStore } from '../stores/uiStore';
import { useChatSession, type ChatRepository, type UseChatSessionResult } from './useChatSession';

const OLLAMA_BASE_URL_KEY = 'ollamaBaseUrl';
const LOCAL_ENGINE_BASE_URL_KEY = 'localEngineBaseUrl';

// Never actually streamed against: sendMessage() below refuses to call the
// underlying hook's sendMessage while `isReady` is false, which is the only
// time this placeholder would be in play.
const UNRESOLVED_MODEL = {} as LanguageModel;

export interface UseActiveChatSessionOptions {
  reasoning?: ReasoningEffort;
  chatRepository?: ChatRepository;
}

export interface UseActiveChatSessionResult extends Omit<UseChatSessionResult, 'sendMessage'> {
  sendMessage: (text: string) => Promise<void>;
  routingError: Error | null;
  isReady: boolean;
}

export function useActiveChatSession(
  options: UseActiveChatSessionOptions = {}
): UseActiveChatSessionResult {
  const provider = useUiStore((state) => state.activeProvider);
  const modelId = useUiStore((state) => state.activeModel);
  const [resolvedModel, setResolvedModel] = useState<LanguageModel | null>(null);
  const [routingError, setRoutingError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!provider || !modelId) {
      setResolvedModel(null);
      setRoutingError(null);
      return;
    }
    // Narrowed to non-null locals: TS control-flow narrowing on `provider`/
    // `modelId` doesn't survive into the nested async function below.
    const activeProvider = provider;
    const activeModelId = modelId;

    async function resolve() {
      try {
        let model: LanguageModel;

        if (activeProvider === 'ollama' || activeProvider === 'local') {
          const baseUrlKey =
            activeProvider === 'ollama' ? OLLAMA_BASE_URL_KEY : LOCAL_ENGINE_BASE_URL_KEY;
          const storedBaseUrl = await getPersisted<string>(baseUrlKey);
          const baseUrl =
            storedBaseUrl ?? (activeProvider === 'ollama' ? DEFAULT_OLLAMA_BASE_URL : null);
          if (baseUrl) {
            await checkEngineConnection(baseUrl);
          }
          model = buildLanguageModel(activeProvider, activeModelId, {
            ollamaBaseUrl: activeProvider === 'ollama' ? (baseUrl ?? undefined) : undefined,
            localEngineBaseUrl: activeProvider === 'local' ? (baseUrl ?? undefined) : undefined,
          });
        } else {
          const apiKey = (await keychain.get(activeProvider)) ?? undefined;
          model = buildLanguageModel(activeProvider, activeModelId, { apiKey });
        }

        if (!cancelled) {
          setResolvedModel(model);
          setRoutingError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setResolvedModel(null);
          setRoutingError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    void resolve();
    return () => {
      cancelled = true;
    };
  }, [provider, modelId]);

  const chatSession = useChatSession({
    model: resolvedModel ?? UNRESOLVED_MODEL,
    reasoning: options.reasoning,
    chatRepository: options.chatRepository,
  });

  const isReady = resolvedModel !== null;

  const sendMessage = async (text: string) => {
    if (!isReady) return;
    await chatSession.sendMessage(text);
  };

  return { ...chatSession, sendMessage, routingError, isReady };
}
