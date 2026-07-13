import { render, screen } from '@testing-library/react';
import { mockWindows } from '@tauri-apps/api/mocks';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '../../contexts/ThemeContext';
import { useUiStore } from '../../stores/uiStore';
import { mockMatchMedia, trackedMockIPC } from '../../test/tauriMocks';
import { SettingsPanel } from './SettingsPanel';

function renderSettingsPanel() {
  return render(
    <ThemeProvider>
      <SettingsPanel />
    </ThemeProvider>
  );
}

beforeEach(() => {
  useUiStore.setState({ activeRightPanel: 'none' });
  mockMatchMedia(false);
  mockWindows('main');
  trackedMockIPC(() => undefined);
});

describe('SettingsPanel', () => {
  it('is closed by default', () => {
    renderSettingsPanel();

    expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('opens when uiStore.activeRightPanel === "settings"', () => {
    useUiStore.setState({ activeRightPanel: 'settings' });
    renderSettingsPanel();

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('includes the theme toggle so appearance can be changed from settings', () => {
    useUiStore.setState({ activeRightPanel: 'settings' });
    renderSettingsPanel();

    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
  });
});
