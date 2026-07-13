import { render, screen } from '@testing-library/react';
import { mockWindows } from '@tauri-apps/api/mocks';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '../../stores/uiStore';
import { mockMatchMedia, trackedMockIPC } from '../../test/tauriMocks';
import { SettingsPanel } from './SettingsPanel';

beforeEach(() => {
  useUiStore.setState({ activeRightPanel: 'none' });
  mockMatchMedia(false);
  mockWindows('main');
  trackedMockIPC(() => undefined);
});

describe('SettingsPanel', () => {
  it('is closed by default', () => {
    render(<SettingsPanel />);

    expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('opens when uiStore.activeRightPanel === "settings"', () => {
    useUiStore.setState({ activeRightPanel: 'settings' });
    render(<SettingsPanel />);

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('includes the theme toggle so appearance can be changed from settings', () => {
    useUiStore.setState({ activeRightPanel: 'settings' });
    render(<SettingsPanel />);

    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
  });
});
