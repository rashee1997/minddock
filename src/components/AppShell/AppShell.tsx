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
    <div
      data-testid="app-shell"
      className="flex h-screen w-screen overflow-hidden bg-bg-primary text-text-primary"
    >
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
      <SettingsPanel />
      <ArtifactPanel />
    </div>
  );
}
