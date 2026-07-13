import { useState } from 'react';
import { useUiStore } from '../../stores/uiStore';
import { ArtifactFrame } from './ArtifactFrame';
import { ArtifactCodeView } from './ArtifactCodeView';

type Tab = 'preview' | 'code';

export function ArtifactPanel() {
  const activeRightPanel = useUiStore((state) => state.activeRightPanel);
  const activeArtifact = useUiStore((state) => state.activeArtifact);
  const [tab, setTab] = useState<Tab>('preview');

  if (activeRightPanel !== 'artifact' || !activeArtifact) return null;

  return (
    <div data-testid="artifact-panel">
      <div role="tablist" aria-label="Artifact view">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'preview'}
          onClick={() => setTab('preview')}
        >
          Preview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'code'}
          onClick={() => setTab('code')}
        >
          Code
        </button>
      </div>
      {tab === 'preview' ? (
        <ArtifactFrame artifact={activeArtifact} />
      ) : (
        <ArtifactCodeView artifact={activeArtifact} />
      )}
    </div>
  );
}
