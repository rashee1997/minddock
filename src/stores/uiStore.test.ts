import { afterEach, describe, expect, it } from 'vitest';
import { useUiStore } from './uiStore';

const initialState = useUiStore.getState();

afterEach(() => {
  useUiStore.setState(initialState, true);
});

describe('uiStore', () => {
  it('activeRightPanel only ever holds one of settings | artifact | none', () => {
    expect(useUiStore.getState().activeRightPanel).toBe('none');

    useUiStore.getState().openSettings();
    expect(useUiStore.getState().activeRightPanel).toBe('settings');

    useUiStore.getState().openArtifact();
    expect(useUiStore.getState().activeRightPanel).toBe('artifact');

    useUiStore.getState().closeRightPanel();
    expect(useUiStore.getState().activeRightPanel).toBe('none');
  });

  it('opening settings while artifact is open closes the artifact panel', () => {
    useUiStore.getState().openArtifact();
    useUiStore.getState().openSettings();

    expect(useUiStore.getState().activeRightPanel).toBe('settings');
  });

  it('opening an artifact while settings is open closes settings', () => {
    useUiStore.getState().openSettings();
    useUiStore.getState().openArtifact();

    expect(useUiStore.getState().activeRightPanel).toBe('artifact');
  });

  it('setActiveModel updates activeProvider and activeModel together', () => {
    useUiStore.getState().setActiveModel('anthropic', 'claude-sonnet-5');

    expect(useUiStore.getState().activeProvider).toBe('anthropic');
    expect(useUiStore.getState().activeModel).toBe('claude-sonnet-5');
  });

  it('openArtifact stores the artifact payload alongside opening the panel', () => {
    const artifact = { kind: 'html' as const, code: '<h1>Hi</h1>' };

    useUiStore.getState().openArtifact(artifact);

    expect(useUiStore.getState().activeRightPanel).toBe('artifact');
    expect(useUiStore.getState().activeArtifact).toEqual(artifact);
  });
});
