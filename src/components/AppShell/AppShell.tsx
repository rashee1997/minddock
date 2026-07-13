import type { ReactNode } from 'react';
import { Sidebar } from '../Sidebar/Sidebar';
import { TopBar } from '../TopBar/TopBar';
import { SettingsPanel } from '../SettingsPanel/SettingsPanel';
import { useUiStore } from '../../stores/uiStore';

export interface AppShellProps {
  children?: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const activeRightPanel = useUiStore((state) => state.activeRightPanel);

  return (
    <div data-testid="app-shell">
      <Sidebar />
      <div>
        <TopBar />
        <main>{children}</main>
      </div>
      <SettingsPanel />
      {activeRightPanel === 'artifact' && (
        <div data-testid="artifact-panel">Artifact</div>
      )}
    </div>
  );
}
