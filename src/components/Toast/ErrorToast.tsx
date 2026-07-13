import type { ErrorToastState } from '../../hooks/useErrorToast';

export interface ErrorToastProps {
  toast: ErrorToastState | null;
  onDismiss: () => void;
}

export function ErrorToast({ toast, onDismiss }: ErrorToastProps) {
  if (!toast) return null;

  return (
    <div
      role="alert"
      data-toast-kind={toast.kind}
      className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-md border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm text-danger"
    >
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="flex-shrink-0 rounded-md px-2 py-1 text-xs font-medium text-danger hover:bg-danger/10"
      >
        Dismiss
      </button>
    </div>
  );
}
