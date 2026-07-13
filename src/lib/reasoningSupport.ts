import type { LanguageModel, ModelMessage } from 'ai';

export type ReasoningEffort =
  | 'provider-default'
  | 'none'
  | 'minimal'
  | 'low'
  | 'medium'
  | 'high'
  | 'xhigh';

// Pinned literal IDs rather than a heuristic (e.g. "contains 'reasoner'") so
// adding a new model always means a deliberate, reviewable edit here.
const REASONING_CAPABLE_MODEL_IDS = new Set([
  'deepseek-reasoner',
  'gemini-2.5-flash-thinking-exp',
  'deepseek-r1:7b',
]);

export function modelSupportsReasoning(modelId: string): boolean {
  return REASONING_CAPABLE_MODEL_IDS.has(modelId);
}

export interface BuildStreamTextOptionsInput {
  model: LanguageModel;
  modelId: string;
  messages: ModelMessage[];
  reasoningEffort?: ReasoningEffort;
}

export interface StreamTextOptions {
  model: LanguageModel;
  messages: ModelMessage[];
  reasoning: ReasoningEffort | undefined;
}

export function buildStreamTextOptions({
  model,
  modelId,
  messages,
  reasoningEffort,
}: BuildStreamTextOptionsInput): StreamTextOptions {
  return {
    model,
    messages,
    reasoning: modelSupportsReasoning(modelId) ? (reasoningEffort ?? 'medium') : undefined,
  };
}
