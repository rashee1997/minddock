import { describe, expect, it } from 'vitest';
import { buildStreamTextOptions, modelSupportsReasoning } from './reasoningSupport';

describe('modelSupportsReasoning', () => {
  it('returns true for known reasoning-capable model IDs', () => {
    expect(modelSupportsReasoning('deepseek-reasoner')).toBe(true);
    expect(modelSupportsReasoning('gemini-2.5-flash-thinking-exp')).toBe(true);
    expect(modelSupportsReasoning('deepseek-r1:7b')).toBe(true);
  });

  it('returns false for standard non-reasoning models', () => {
    expect(modelSupportsReasoning('gpt-5')).toBe(false);
    expect(modelSupportsReasoning('claude-sonnet-5')).toBe(false);
    expect(modelSupportsReasoning('gemini-2.5-flash')).toBe(false);
  });
});

describe('buildStreamTextOptions', () => {
  const model = { fake: 'language-model' } as never;
  const messages = [{ role: 'user', content: 'hi' }] as never;

  it('sets reasoning: undefined — the key is present, not omitted — when the model does not support it', () => {
    const options = buildStreamTextOptions({ model, modelId: 'gpt-5', messages });

    expect(Object.prototype.hasOwnProperty.call(options, 'reasoning')).toBe(true);
    expect(options.reasoning).toBeUndefined();
  });

  it('passes a reasoning effort through when the model supports it', () => {
    const options = buildStreamTextOptions({
      model,
      modelId: 'deepseek-reasoner',
      messages,
      reasoningEffort: 'high',
    });

    expect(options.reasoning).toBe('high');
  });

  it('defaults to "medium" reasoning effort for a reasoning-capable model when none is specified', () => {
    const options = buildStreamTextOptions({ model, modelId: 'deepseek-reasoner', messages });

    expect(options.reasoning).toBe('medium');
  });
});
