import { create } from 'zustand';

export type RightPanel = 'none' | 'settings' | 'artifact';

export interface UiState {
  activeRightPanel: RightPanel;
  sidebarCollapsed: boolean;
  activeProvider: string | null;
  activeModel: string | null;
  openSettings: () => void;
  openArtifact: () => void;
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
  openSettings: () => set({ activeRightPanel: 'settings' }),
  openArtifact: () => set({ activeRightPanel: 'artifact' }),
  closeRightPanel: () => set({ activeRightPanel: 'none' }),
  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setActiveModel: (provider, model) =>
    set({ activeProvider: provider, activeModel: model }),
}));
