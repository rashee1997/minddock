import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DetectedArtifact } from '../../lib/detectArtifact';
import { useUiStore } from '../../stores/uiStore';
import { ArtifactPanel } from './ArtifactPanel';

const SAMPLE_ARTIFACT: DetectedArtifact = { kind: 'html', code: '<h1>Hi</h1>' };

beforeEach(() => {
  useUiStore.setState({ activeRightPanel: 'none', activeArtifact: null });
});

describe('ArtifactPanel', () => {
  it('defaults to the Preview tab', () => {
    useUiStore.setState({
      activeRightPanel: 'artifact',
      activeArtifact: SAMPLE_ARTIFACT,
    });
    render(<ArtifactPanel />);

    expect(screen.getByRole('tab', { name: 'Preview' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByTitle('Artifact preview')).toBeInTheDocument();
  });

  it('clicking Code shows ArtifactCodeView and hides the iframe', async () => {
    useUiStore.setState({
      activeRightPanel: 'artifact',
      activeArtifact: SAMPLE_ARTIFACT,
    });
    const user = userEvent.setup();
    render(<ArtifactPanel />);

    await user.click(screen.getByRole('tab', { name: 'Code' }));

    expect(screen.queryByTitle('Artifact preview')).not.toBeInTheDocument();
    expect(screen.getByText('<h1>Hi</h1>')).toBeInTheDocument();
  });

  it('the rendered iframe\'s sandbox attribute equals "allow-scripts"', () => {
    useUiStore.setState({
      activeRightPanel: 'artifact',
      activeArtifact: SAMPLE_ARTIFACT,
    });
    render(<ArtifactPanel />);

    expect(screen.getByTitle('Artifact preview')).toHaveAttribute(
      'sandbox',
      'allow-scripts'
    );
  });

  it('opening an artifact closes SettingsPanel if it was open', () => {
    useUiStore.getState().openSettings();
    expect(useUiStore.getState().activeRightPanel).toBe('settings');

    useUiStore.getState().openArtifact(SAMPLE_ARTIFACT);

    expect(useUiStore.getState().activeRightPanel).toBe('artifact');
  });
});
