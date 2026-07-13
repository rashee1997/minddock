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
    <div role="group" aria-label="Theme">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={preference === option.value}
          onClick={() => setThemePreference(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
