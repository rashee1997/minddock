import { act, render, screen } from '@testing-library/react';
import { mockWindows } from '@tauri-apps/api/mocks';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DetectedArtifact } from '../../lib/detectArtifact';
import { useUiStore } from '../../stores/uiStore';
import { mockMatchMedia, trackedMockIPC } from '../../test/tauriMocks';
import { AppShell } from './AppShell';

const SAMPLE_ARTIFACT: DetectedArtifact = { kind: 'html', code: '<p>hi</p>' };

beforeEach(() => {
  useUiStore.setState({
    activeRightPanel: 'none',
    sidebarCollapsed: false,
    activeArtifact: null,
  });
  mockMatchMedia(false);
  mockWindows('main');
  trackedMockIPC(() => null);
});

describe('AppShell', () => {
  it('opening Settings while an artifact panel is open closes the artifact panel', async () => {
    useUiStore.getState().openArtifact(SAMPLE_ARTIFACT);
    const user = userEvent.setup();
    render(<AppShell />);

    expect(screen.getByTestId('artifact-panel')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.queryByTestId('artifact-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('settings-panel')).toBeInTheDocument();
  });

  it('opening an artifact panel while Settings is open closes Settings', () => {
    useUiStore.getState().openSettings();
    render(<AppShell />);

    expect(screen.getByTestId('settings-panel')).toBeInTheDocument();

    act(() => {
      useUiStore.getState().openArtifact(SAMPLE_ARTIFACT);
    });

    expect(screen.queryByTestId('settings-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('artifact-panel')).toBeInTheDocument();
  });
});
