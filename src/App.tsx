import { AppShell } from './components/AppShell/AppShell';
import { useTheme } from './hooks/useTheme';

export function App() {
  useTheme(); // resolves + applies theme and reveals the window once ready

  return <AppShell />;
}
