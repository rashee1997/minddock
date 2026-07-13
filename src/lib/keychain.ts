import { invoke } from '@tauri-apps/api/core';

export const keychain = {
  save: (provider: string, apiKey: string): Promise<void> =>
    invoke('save_api_key', { provider, apiKey }),
  get: (provider: string): Promise<string | null> =>
    invoke('get_api_key', { provider }),
  delete: (provider: string): Promise<void> =>
    invoke('delete_api_key', { provider }),
};
