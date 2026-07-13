import { create } from 'zustand';
import type { DetectedArtifact } from '../lib/detectArtifact';

export type RightPanel = 'none' | 'settings' | 'artifact';

export interface UiState {
  activeRightPanel: RightPanel;
  sidebarCollapsed: boolean;
  activeProvider: string | null;
  activeModel: string | null;
  activeArtifact: DetectedArtifact | null;
  openSettings: () => void;
  openArtifact: (artifact?: DetectedArtifact) => void;
  closeRightPanel: () => void;
  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setActiveModel: (provider: string, model: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeRightPanel: 'none',
  sidebarCollapsed: false,
  activeProvider: null,
  activeModel: null,
  activeArtifact: null,
  openSettings: () => set({ activeRightPanel: 'settings' }),
  openArtifact: (artifact) =>
    set((state) => ({
      activeRightPanel: 'artifact',
      activeArtifact: artifact ?? state.activeArtifact,
    })),
  closeRightPanel: () => set({ activeRightPanel: 'none' }),
  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setActiveModel: (provider, model) =>
    set({ activeProvider: provider, activeModel: model }),
}));
