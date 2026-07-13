import { act, renderHook, waitFor } from '@testing-library/react';
import { emit } from '@tauri-apps/api/event';
import { mockWindows } from '@tauri-apps/api/mocks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockMatchMedia, trackedMockIPC } from '../test/tauriMocks';
import { useTheme } from './useTheme';

function mockStore(storedPreference: string | null) {
  return trackedMockIPC((cmd) => {
    if (cmd === 'plugin:store|get') return storedPreference;
    if (cmd === 'plugin:store|set') return undefined;
    if (cmd === 'plugin:window|show') return undefined;
    return undefined;
  });
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
});

describe('useTheme', () => {
  it('defaults to system preference when no stored value exists', async () => {
    mockMatchMedia(false);
    mockWindows('main');
    mockStore(null);

    const { result } = renderHook(() => useTheme());

    await waitFor(() => expect(result.current.preference).toBe('system'));
  });

  it('applies data-theme="dark" when preference is system and OS reports dark', async () => {
    mockMatchMedia(true);
    mockWindows('main');
    mockStore(null);

    renderHook(() => useTheme());

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    );
  });

  it('applies data-theme="light" when preference is system and OS reports light', async () => {
    mockMatchMedia(false);
    mockWindows('main');
    mockStore(null);

    renderHook(() => useTheme());

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    );
  });

  it('an explicit light or dark preference ignores the OS value entirely', async () => {
    mockMatchMedia(true); // OS says dark
    mockWindows('main');
    mockStore('light'); // explicit preference says light

    renderHook(() => useTheme());

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    );
  });

  it('subscribes to onThemeChanged only while preference is system', async () => {
    mockMatchMedia(false);
    mockWindows('main');
    mockStore(null); // no stored preference -> defaults to "system"

    renderHook(() => useTheme());

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    );

    // A live OS event is only observed by a hook that actually subscribed.
    await act(async () => {
      await emit('tauri://theme-changed', 'dark');
    });

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    );
  });

  it('unsubscribes from onThemeChanged when preference changes away from system', async () => {
    mockMatchMedia(false);
    mockWindows('main');
    mockStore('system');

    const { result } = renderHook(() => useTheme());

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    );

    await act(async () => {
      result.current.setThemePreference('dark');
    });

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    );

    // If the old "system" subscription were still live, this would flip it to light.
    await act(async () => {
      await emit('tauri://theme-changed', 'light');
    });

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('updates data-theme live when an OS theme-changed event fires in system mode', async () => {
    mockMatchMedia(false);
    mockWindows('main');
    mockStore(null);

    renderHook(() => useTheme());

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    );

    await act(async () => {
      await emit('tauri://theme-changed', 'dark');
    });

    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    );
  });

  it('persists the preference value, not the resolved theme, to the store', async () => {
    mockMatchMedia(true); // OS/resolved theme would be "dark"
    mockWindows('main');
    const calls = mockStore(null);

    const { result } = renderHook(() => useTheme());

    await waitFor(() => expect(result.current.preference).toBe('system'));

    await act(async () => {
      result.current.setThemePreference('light');
    });

    await waitFor(() => {
      const setCall = calls.find((c) => c.cmd === 'plugin:store|set');
      expect(setCall).toBeDefined();
      expect(
        (setCall!.payload as { value?: string }).value
      ).toBe('light'); // the preference, not the resolved "dark" theme
    });
  });

  it('window.show() is only called after the first theme resolution completes', async () => {
    mockMatchMedia(false);
    mockWindows('main');
    const order: string[] = [];
    trackedMockIPC((cmd) => {
      if (cmd === 'plugin:store|get') return null;
      if (cmd === 'plugin:window|show') {
        order.push('show');
      }
      return undefined;
    });

    const applySpy = vi.fn(() => {
      order.push('apply');
    });
    const originalSetAttribute = document.documentElement.setAttribute.bind(
      document.documentElement
    );
    vi.spyOn(document.documentElement, 'setAttribute').mockImplementation(
      (name, value) => {
        if (name === 'data-theme') applySpy();
        return originalSetAttribute(name, value);
      }
    );

    renderHook(() => useTheme());

    await waitFor(() => expect(order).toContain('show'));

    expect(order.indexOf('apply')).toBeLessThan(order.indexOf('show'));
    expect(order.indexOf('apply')).toBeGreaterThanOrEqual(0);

    vi.restoreAllMocks();
  });
});
