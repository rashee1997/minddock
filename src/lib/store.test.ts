import { describe, expect, it } from 'vitest';
import { mockIPC } from '@tauri-apps/api/mocks';
import { trackedMockIPC } from '../test/tauriMocks';
import { getPersisted, setPersisted } from './store';

describe('store', () => {
  it('getPersisted/setPersisted always target the settings.json store path, regardless of key', async () => {
    const calls = trackedMockIPC(() => undefined);

    await getPersisted('theme-preference');
    await setPersisted('theme-preference', 'dark');

    expect(calls.map((c) => c.cmd)).toEqual(['plugin:store|get', 'plugin:store|set']);
    for (const call of calls) {
      expect(call.payload).toMatchObject({ path: 'settings.json' });
    }
  });

  it('getPersisted returns null, not undefined, when plugin:store|get resolves to undefined', async () => {
    mockIPC((cmd) => {
      if (cmd === 'plugin:store|get') return undefined;
      return undefined;
    });

    const result = await getPersisted('never-set-key');

    expect(result).toBeNull();
  });

  it('setPersisted invokes plugin:store|set with {path, key, value}', async () => {
    const calls = trackedMockIPC(() => undefined);

    await setPersisted('sidebar-collapsed', true);

    expect(calls).toHaveLength(1);
    expect(calls[0].cmd).toBe('plugin:store|set');
    expect(calls[0].payload).toMatchObject({
      path: 'settings.json',
      key: 'sidebar-collapsed',
      value: true,
    });
  });
});
