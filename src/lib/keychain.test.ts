import { describe, expect, it } from 'vitest';
import { trackedMockIPC } from '../test/tauriMocks';
import { keychain } from './keychain';

describe('keychain', () => {
  it('save/get/delete invoke the matching Rust commands with the provider payload', async () => {
    const calls = trackedMockIPC((cmd) => {
      if (cmd === 'get_api_key') return 'sk-stored';
      return undefined;
    });

    await keychain.save('anthropic', 'sk-new');
    await expect(keychain.get('anthropic')).resolves.toBe('sk-stored');
    await keychain.delete('anthropic');

    expect(calls.map((c) => c.cmd)).toEqual([
      'save_api_key',
      'get_api_key',
      'delete_api_key',
    ]);
    expect(calls[0].payload).toMatchObject({
      provider: 'anthropic',
      apiKey: 'sk-new',
    });
  });
});
