import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '../../stores/uiStore';
import { mockMatchMedia, trackedMockIPC } from '../../test/tauriMocks';
import { Sidebar } from './Sidebar';

beforeEach(() => {
  useUiStore.setState({ sidebarCollapsed: false });
  mockMatchMedia(false);
});

afterEach(() => {
  useUiStore.setState({ sidebarCollapsed: false });
});

function mockStore(storedCollapsed: unknown) {
  return trackedMockIPC((cmd) => {
    if (cmd === 'plugin:store|get') return storedCollapsed;
    if (cmd === 'plugin:store|set') return undefined;
    return undefined;
  });
}

describe('Sidebar', () => {
  it('renders expanded by default', () => {
    mockStore(null);
    render(<Sidebar />);

    expect(screen.getByRole('navigation')).toHaveAttribute(
      'data-state',
      'expanded'
    );
  });

  it('toggling the collapse button switches sidebar to icon-rail state', async () => {
    mockStore(null);
    const user = userEvent.setup();
    render(<Sidebar />);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }); // flush the initial rehydration effect

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

    expect(screen.getByRole('navigation')).toHaveAttribute(
      'data-state',
      'collapsed'
    );
  });

  it('collapsed state persists via the store and rehydrates on next mount', async () => {
    const calls = mockStore(null);
    const user = userEvent.setup();
    const { unmount } = render(<Sidebar />);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }); // flush the initial rehydration effect

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

    const setCall = calls.find((c) => c.cmd === 'plugin:store|set');
    expect(setCall).toBeDefined();
    expect((setCall!.payload as { value?: boolean }).value).toBe(true);

    unmount();
    useUiStore.setState({ sidebarCollapsed: false }); // simulate a fresh app start

    mockStore(true); // next mount reads the persisted value back
    render(<Sidebar />);

    expect(
      await screen.findByRole('navigation')
    ).toHaveAttribute('data-state', 'collapsed');
  });
});
