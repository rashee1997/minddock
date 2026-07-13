import { mockIPC } from '@tauri-apps/api/mocks';

export interface TrackedIpcCall {
  cmd: string;
  payload: unknown;
}

export function trackedMockIPC(
  handler?: (cmd: string, payload: Record<string, unknown>) => unknown
): TrackedIpcCall[] {
  const calls: TrackedIpcCall[] = [];
  mockIPC((cmd, payload) => {
    calls.push({ cmd, payload });
    return handler?.(cmd, payload as Record<string, unknown>);
  }, { shouldMockEvents: true });
  return calls;
}

export function mockMatchMedia(prefersDark: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' ? prefersDark : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}
