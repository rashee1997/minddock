export type ArtifactKind = 'html' | 'react';

export interface DetectedArtifact {
  kind: ArtifactKind;
  code: string;
}

const KIND_BY_LANGUAGE: Record<string, ArtifactKind> = {
  html: 'html',
  jsx: 'react',
  tsx: 'react',
};

const FENCED_BLOCK = /```(\w+)\n([\s\S]*?)```/g;

/**
 * When a message contains multiple qualifying blocks (e.g. a revised
 * answer), the last one wins - it reflects the final intended artifact.
 */
export function detectArtifact(message: string): DetectedArtifact | null {
  let detected: DetectedArtifact | null = null;

  for (const match of message.matchAll(FENCED_BLOCK)) {
    const kind = KIND_BY_LANGUAGE[match[1].toLowerCase()];
    if (kind) {
      detected = { kind, code: match[2].trim() };
    }
  }

  return detected;
}
