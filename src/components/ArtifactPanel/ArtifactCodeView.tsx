import type { DetectedArtifact } from '../../lib/detectArtifact';

export interface ArtifactCodeViewProps {
  artifact: DetectedArtifact;
}

export function ArtifactCodeView({ artifact }: ArtifactCodeViewProps) {
  return (
    <pre>
      <code>{artifact.code}</code>
    </pre>
  );
}
