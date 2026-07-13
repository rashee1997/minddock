import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '../../stores/uiStore';
import { TopBar } from './TopBar';

beforeEach(() => {
  useUiStore.setState({ activeRightPanel: 'none' });
});

describe('TopBar', () => {
  it('renders ModelSelector and a Settings trigger', () => {
    render(<TopBar />);

    expect(screen.getByTestId('model-selector')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
  });
});
