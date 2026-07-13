import { useCallback, useEffect, useRef, useState } from 'react';
import { MissingApiKeyError, UnknownProviderError } from '../lib/providerRegistry';
import { EngineUnreachableError } from '../lib/engineConnection';

export type ErrorToastKind = 'missing-key' | 'engine-unreachable' | 'generic';

export interface ErrorToastState {
  id: string;
  kind: ErrorToastKind;
  message: string;
}

function classify(error: Error): { kind: ErrorToastKind; message: string } {
  if (error instanceof MissingApiKeyError) {
    return {
      kind: 'missing-key',
      message: 'No API key saved for this provider. Add one in Settings to continue.',
    };
  }
  if (error instanceof EngineUnreachableError) {
    return {
      kind: 'engine-unreachable',
      message: "Can't reach the local engine. Make sure it's running, then try again.",
    };
  }
  if (error instanceof UnknownProviderError) {
    return { kind: 'generic', message: error.message };
  }
  return { kind: 'generic', message: 'Something went wrong. Please try again.' };
}

export interface UseErrorToastResult {
  toast: ErrorToastState | null;
  dismiss: () => void;
}

export function useErrorToast(error: Error | null): UseErrorToastResult {
  const [toast, setToast] = useState<ErrorToastState | null>(null);
  const lastHandledErrorRef = useRef<Error | null>(null);

  useEffect(() => {
    if (!error || error === lastHandledErrorRef.current) {
      return;
    }
    lastHandledErrorRef.current = error;
    const classified = classify(error);

    setToast((current) =>
      // Same error kind already showing: keep the existing toast instance
      // rather than pushing a second one for a fresh occurrence of the same
      // failure (e.g. two "missing key" errors moments apart).
      current && current.kind === classified.kind
        ? current
        : { id: crypto.randomUUID(), kind: classified.kind, message: classified.message }
    );
  }, [error]);

  const dismiss = useCallback(() => {
    setToast(null);
  }, []);

  return { toast, dismiss };
}
