import { invoke } from '@tauri-apps/api/core';

const STORE_PATH = 'settings.json';

export async function getPersisted<T>(key: string): Promise<T | null> {
  const value = await invoke<T | null | undefined>('plugin:store|get', {
    path: STORE_PATH,
    key,
  });
  return value ?? null;
}

export async function setPersisted<T>(key: string, value: T): Promise<void> {
  await invoke('plugin:store|set', {
    path: STORE_PATH,
    key,
    value,
  });
}
