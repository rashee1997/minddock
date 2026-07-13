import { ModelSelector } from '../ModelSelector/ModelSelector';
import { useUiStore } from '../../stores/uiStore';

export function TopBar() {
  const openSettings = useUiStore((state) => state.openSettings);

  return (
    <header>
      <ModelSelector />
      <button type="button" onClick={openSettings}>
        Settings
      </button>
    </header>
  );
}
