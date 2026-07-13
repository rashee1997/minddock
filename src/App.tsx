import { AppShell } from './components/AppShell/AppShell';
import { ChatWindow } from './components/ChatWindow/ChatWindow';
import { ThemeProvider } from './contexts/ThemeContext';

export function App() {
  return (
    <ThemeProvider>
      <AppShell>
        <ChatWindow />
      </AppShell>
    </ThemeProvider>
  );
}
