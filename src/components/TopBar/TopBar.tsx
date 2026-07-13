import { ModelSelector } from '../ModelSelector/ModelSelector';
import { useUiStore } from '../../stores/uiStore';

export function TopBar() {
  const openSettings = useUiStore((state) => state.openSettings);

  return (
    <header className="flex h-14 flex-shrink-0 items-center justify-between border-b border-border-subtle bg-bg-secondary px-4">
      <ModelSelector />
      <button
        type="button"
        onClick={openSettings}
        className="rounded-md p-2 text-sm text-text-secondary hover:bg-bg-elevated hover:text-text-primary"
      >
        Settings
      </button>
    </header>
  );
}
