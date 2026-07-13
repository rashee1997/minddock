import { useThemeContext } from '../../contexts/ThemeContext';
import { useUiStore } from '../../stores/uiStore';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { ProviderKeyForm } from './ProviderKeyForm';

const KEY_PROVIDERS = ['anthropic', 'openai'];

export function SettingsPanel() {
  const activeRightPanel = useUiStore((state) => state.activeRightPanel);
  const { preference, setThemePreference } = useThemeContext();

  if (activeRightPanel !== 'settings') return null;

  return (
    <div data-testid="settings-panel">
      <h2>Settings</h2>
      <ThemeToggle preference={preference} setThemePreference={setThemePreference} />
      {KEY_PROVIDERS.map((provider) => (
        <ProviderKeyForm key={provider} provider={provider} />
      ))}
    </div>
  );
}
