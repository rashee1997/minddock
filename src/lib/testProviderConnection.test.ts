import { afterEach, describe, expect, it, vi } from 'vitest';
import { testProviderConnection } from './testProviderConnection';

afterEach(() => {
  vi.unstubAllGlobals();
});

const TEST_URL = 'https://api.anthropic.com/v1/models';

describe('testProviderConnection', () => {
  it('returns true when the request resolves with an ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    await expect(testProviderConnection(TEST_URL, 'sk-1')).resolves.toBe(true);
  });

  it('returns false when the network request throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    await expect(testProviderConnection(TEST_URL, 'sk-1')).resolves.toBe(false);
  });

  it('requests the exact URL it was given', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await testProviderConnection(TEST_URL, 'sk-1');

    expect(fetchMock).toHaveBeenCalledWith(
      TEST_URL,
      expect.objectContaining({ headers: { Authorization: 'Bearer sk-1' } })
    );
  });
});
