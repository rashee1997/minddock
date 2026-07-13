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
    <div
      data-testid="artifact-panel"
      className="flex w-[480px] flex-shrink-0 flex-col border-l border-border-subtle bg-bg-secondary"
    >
      <div
        role="tablist"
        aria-label="Artifact view"
        className="flex gap-1 border-b border-border-subtle p-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'preview'}
          onClick={() => setTab('preview')}
          className="rounded-[calc(var(--radius-md)-4px)] px-3 py-1 text-sm text-text-secondary aria-selected:bg-accent aria-selected:text-accent-fg"
        >
          Preview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'code'}
          onClick={() => setTab('code')}
          className="rounded-[calc(var(--radius-md)-4px)] px-3 py-1 text-sm text-text-secondary aria-selected:bg-accent aria-selected:text-accent-fg"
        >
          Code
        </button>
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'preview' ? (
          <ArtifactFrame artifact={activeArtifact} />
        ) : (
          <ArtifactCodeView artifact={activeArtifact} />
        )}
      </div>
    </div>
  );
}
