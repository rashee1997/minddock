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
    <div
      data-testid="settings-panel"
      className="flex w-96 flex-shrink-0 flex-col gap-6 overflow-y-auto border-l border-border-subtle bg-bg-secondary p-5"
    >
      <h2 className="text-lg font-semibold text-text-primary">Settings</h2>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-text-secondary">Theme</h3>
        <ThemeToggle preference={preference} setThemePreference={setThemePreference} />
      </section>
      <section className="flex flex-col gap-4">
        <h3 className="text-sm font-medium text-text-secondary">API Keys</h3>
        {KEY_PROVIDERS.map((provider) => (
          <ProviderKeyForm key={provider} provider={provider} />
        ))}
      </section>
    </div>
  );
}
