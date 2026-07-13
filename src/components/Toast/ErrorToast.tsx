import type { ErrorToastState } from '../../hooks/useErrorToast';

export interface ErrorToastProps {
  toast: ErrorToastState | null;
  onDismiss: () => void;
}

export function ErrorToast({ toast, onDismiss }: ErrorToastProps) {
  if (!toast) return null;

  return (
    <div role="alert" data-toast-kind={toast.kind}>
      <span>{toast.message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss">
        Dismiss
      </button>
    </div>
  );
}
