import { afterEach, describe, expect, it, vi } from 'vitest';
import { testProviderConnection } from './testProviderConnection';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('testProviderConnection', () => {
  it('returns true when the request resolves with an ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    await expect(testProviderConnection('anthropic', 'sk-1')).resolves.toBe(true);
  });

  it('returns false when the network request throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    await expect(testProviderConnection('anthropic', 'sk-1')).resolves.toBe(false);
  });
});
