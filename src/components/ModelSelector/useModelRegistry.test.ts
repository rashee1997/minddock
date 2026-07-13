import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useModelRegistry } from './useModelRegistry';

afterEach(() => {
  vi.restoreAllMocks();
});

function flatModelIds(groups: ReturnType<typeof useModelRegistry>) {
  return groups.flatMap((group) => group.models.map((model) => model.id));
}

describe('useModelRegistry', () => {
  it('includes every static catalog entry for OpenAI, Anthropic, DeepSeek, and Google', () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useModelRegistry());
    const providers = result.current.map((group) => group.provider);

    expect(providers).toEqual(expect.arrayContaining(['openai', 'anthropic', 'deepseek', 'google']));
  });

  it('fetches {ollamaBaseUrl}/models and merges results into a "Local" group', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ id: 'llama3' }, { id: 'mistral' }] }),
    } as Response);

    const { result } = renderHook(() => useModelRegistry('http://localhost:11434/v1'));

    await waitFor(() => {
      expect(flatModelIds(result.current)).toEqual(expect.arrayContaining(['llama3', 'mistral']));
    });

    expect(fetch).toHaveBeenCalledWith('http://localhost:11434/v1/models');
    const localGroup = result.current.find((group) => group.provider === 'local');
    expect(localGroup?.label).toBe('Local');
  });

  it('falls back to just the static catalog when the Ollama fetch fails or times out', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useModelRegistry());

    await waitFor(() => {
      expect(result.current.some((group) => group.provider === 'openai')).toBe(true);
    });

    const localGroup = result.current.find((group) => group.provider === 'local');
    expect(localGroup?.models ?? []).toHaveLength(0);
  });

  it('does not list the same model twice if it appears in both the static catalog and a dynamic fetch', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ id: 'gpt-5' }, { id: 'llama3' }] }),
    } as Response);

    const { result } = renderHook(() => useModelRegistry());

    await waitFor(() => {
      expect(flatModelIds(result.current)).toEqual(expect.arrayContaining(['llama3']));
    });

    const ids = flatModelIds(result.current);
    expect(ids.filter((id) => id === 'gpt-5')).toHaveLength(1);
  });

  it('a slow/hanging fetch does not block cloud models from appearing', () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useModelRegistry());

    expect(result.current.some((group) => group.provider === 'anthropic')).toBe(true);
    expect(result.current.some((group) => group.provider === 'openai')).toBe(true);
  });
});
