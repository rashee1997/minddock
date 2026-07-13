import { useCallback, useEffect, useRef, useState } from 'react';
import type { UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getPersisted, setPersisted } from '../lib/store';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const THEME_PREFERENCE_KEY = 'theme-preference';

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

function readSystemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? readSystemTheme() : preference;
}

function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.setAttribute('data-theme', theme);
}

export interface UseThemeResult {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setThemePreference: (preference: ThemePreference) => void;
}

export function useTheme(): UseThemeResult {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const unlistenRef = useRef<UnlistenFn | null>(null);
  const hasShownWindowRef = useRef(false);

  const unsubscribeFromOsChanges = useCallback(() => {
    unlistenRef.current?.();
    unlistenRef.current = null;
  }, []);

  const subscribeToOsChanges = useCallback(() => {
    getCurrentWindow()
      .onThemeChanged(({ payload }) => {
        const nextTheme = payload as ResolvedTheme;
        setResolvedTheme(nextTheme);
        applyTheme(nextTheme);
      })
      .then((unlisten) => {
        unlistenRef.current = unlisten;
      });
  }, []);

  const resolveAndApply = useCallback(
    (nextPreference: ThemePreference) => {
      const theme = resolveTheme(nextPreference);
      setResolvedTheme(theme);
      applyTheme(theme);

      unsubscribeFromOsChanges();
      if (nextPreference === 'system') {
        subscribeToOsChanges();
      }

      if (!hasShownWindowRef.current) {
        hasShownWindowRef.current = true;
        void getCurrentWindow().show();
      }
    },
    [subscribeToOsChanges, unsubscribeFromOsChanges]
  );

  useEffect(() => {
    let cancelled = false;

    getPersisted<string>(THEME_PREFERENCE_KEY).then((stored) => {
      if (cancelled) return;
      const initialPreference = isThemePreference(stored) ? stored : 'system';
      setPreference(initialPreference);
      resolveAndApply(initialPreference);
    });

    return () => {
      cancelled = true;
      unsubscribeFromOsChanges();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setThemePreference = useCallback(
    (nextPreference: ThemePreference) => {
      setPreference(nextPreference);
      resolveAndApply(nextPreference);
      void setPersisted(THEME_PREFERENCE_KEY, nextPreference);
    },
    [resolveAndApply]
  );

  return { preference, resolvedTheme, setThemePreference };
}
