import type { ReactNode } from 'react';
import { Sidebar } from '../Sidebar/Sidebar';
import { TopBar } from '../TopBar/TopBar';
import { SettingsPanel } from '../SettingsPanel/SettingsPanel';
import { ArtifactPanel } from '../ArtifactPanel/ArtifactPanel';

export interface AppShellProps {
  children?: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div data-testid="app-shell">
      <Sidebar />
      <div>
        <TopBar />
        <main>{children}</main>
      </div>
      <SettingsPanel />
      <ArtifactPanel />
    </div>
  );
}
