import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '../../stores/uiStore';
import { trackedMockIPC } from '../../test/tauriMocks';
import { SettingsPanel } from './SettingsPanel';

beforeEach(() => {
  useUiStore.setState({ activeRightPanel: 'none' });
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
});
