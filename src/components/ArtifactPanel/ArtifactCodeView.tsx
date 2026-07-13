import type { DetectedArtifact } from '../../lib/detectArtifact';

export interface ArtifactCodeViewProps {
  artifact: DetectedArtifact;
}

export function ArtifactCodeView({ artifact }: ArtifactCodeViewProps) {
  return (
    <pre className="h-full overflow-auto p-4 text-sm text-text-primary">
      <code>{artifact.code}</code>
    </pre>
  );
}
