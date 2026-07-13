import type { ThemePreference } from '../../hooks/useTheme';

export interface ThemeToggleProps {
  preference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
}

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export function ThemeToggle({ preference, setThemePreference }: ThemeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex rounded-md border border-border-subtle bg-bg-primary p-1"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={preference === option.value}
          onClick={() => setThemePreference(option.value)}
          className="rounded-[calc(var(--radius-md)-4px)] px-3 py-1 text-sm text-text-secondary hover:text-text-primary aria-pressed:bg-accent aria-pressed:text-accent-fg aria-pressed:hover:text-accent-fg"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
