import { ARTIFACT_SANDBOX, buildPreviewDocument } from '../../lib/buildPreviewDocument';
import type { DetectedArtifact } from '../../lib/detectArtifact';

export interface ArtifactFrameProps {
  artifact: DetectedArtifact;
}

export function ArtifactFrame({ artifact }: ArtifactFrameProps) {
  return (
    <iframe
      title="Artifact preview"
      sandbox={ARTIFACT_SANDBOX}
      srcDoc={buildPreviewDocument(artifact)}
      className="h-full w-full border-0 bg-white"
    />
  );
}
