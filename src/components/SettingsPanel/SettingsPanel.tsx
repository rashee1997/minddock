import { useUiStore } from '../../stores/uiStore';
import { ProviderKeyForm } from './ProviderKeyForm';

const KEY_PROVIDERS = ['anthropic', 'openai'];

export function SettingsPanel() {
  const activeRightPanel = useUiStore((state) => state.activeRightPanel);

  if (activeRightPanel !== 'settings') return null;

  return (
    <div data-testid="settings-panel">
      <h2>Settings</h2>
      {KEY_PROVIDERS.map((provider) => (
        <ProviderKeyForm key={provider} provider={provider} />
      ))}
    </div>
  );
}
