import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkEngineConnection, EngineUnreachableError } from './engineConnection';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('checkEngineConnection', () => {
  it('resolves when the engine responds ok', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true } as Response);

    await expect(checkEngineConnection('http://localhost:11434/v1')).resolves.toBeUndefined();
  });

  it('surfaces an EngineUnreachableError distinct from a generic error when the connection itself fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(checkEngineConnection('http://localhost:11434/v1')).rejects.toThrow(
      EngineUnreachableError
    );
  });

  it('surfaces a generic error (not EngineUnreachableError) for a non-connection failure, e.g. a bad response status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 500 } as Response);

    const rejection = checkEngineConnection('http://localhost:11434/v1');
    await expect(rejection).rejects.toThrow();
    await expect(rejection).rejects.not.toBeInstanceOf(EngineUnreachableError);
  });
});
