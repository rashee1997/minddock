import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '../../stores/uiStore';
import { ModelSelector } from './ModelSelector';
import type { ProviderGroup } from './useModelRegistry';

const STUB_GROUPS: ProviderGroup[] = [
  {
    provider: 'anthropic',
    label: 'Anthropic',
    models: [
      { id: 'claude-sonnet-5', label: 'Claude Sonnet 5' },
      { id: 'claude-opus-4-8', label: 'Claude Opus 4.8' },
    ],
  },
  {
    provider: 'openai',
    label: 'OpenAI',
    models: [{ id: 'gpt-5', label: 'GPT-5' }],
  },
  {
    provider: 'local',
    label: 'Local',
    models: [{ id: 'llama-3', label: 'Llama 3' }],
  },
];

// ModelSelector only renders whatever groups the registry hook returns, so its
// tests mock that hook directly rather than exercising the real Ollama fetch
// (that behavior has its own dedicated tests in useModelRegistry.test.ts).
vi.mock('./useModelRegistry', () => ({
  useModelRegistry: () => STUB_GROUPS,
}));

beforeEach(() => {
  useUiStore.setState({ activeProvider: null, activeModel: null });
});

describe('ModelSelector', () => {
  it('renders models grouped by provider from the injected registry data', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    await user.click(screen.getByRole('button', { name: 'Select model' }));

    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getByText('Anthropic')).toBeInTheDocument();
    expect(
      within(listbox).getByRole('option', { name: 'Claude Sonnet 5' })
    ).toBeInTheDocument();
    expect(within(listbox).getByText('OpenAI')).toBeInTheDocument();
    expect(
      within(listbox).getByRole('option', { name: 'GPT-5' })
    ).toBeInTheDocument();
  });

  it('renders a separate "Local" group distinct from cloud providers', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    await user.click(screen.getByRole('button', { name: 'Select model' }));

    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getByText('Local')).toBeInTheDocument();
    expect(
      within(listbox).getByRole('option', { name: 'Llama 3' })
    ).toBeInTheDocument();
  });

  it('selecting a model updates uiStore.activeProvider and activeModel', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    await user.click(screen.getByRole('button', { name: 'Select model' }));
    await user.click(screen.getByRole('option', { name: 'GPT-5' }));

    expect(useUiStore.getState().activeProvider).toBe('openai');
    expect(useUiStore.getState().activeModel).toBe('gpt-5');
  });

  it('selecting a model closes the dropdown', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    await user.click(screen.getByRole('button', { name: 'Select model' }));
    await user.click(screen.getByRole('option', { name: 'GPT-5' }));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('the active model is visually indicated when the dropdown is reopened', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    await user.click(screen.getByRole('button', { name: 'Select model' }));
    await user.click(screen.getByRole('option', { name: 'GPT-5' }));

    await user.click(screen.getByRole('button', { name: 'GPT-5' }));

    expect(screen.getByRole('option', { name: 'GPT-5' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(
      screen.getByRole('option', { name: 'Claude Sonnet 5' })
    ).toHaveAttribute('aria-selected', 'false');
  });

  it('the trigger button is wired to the listbox via aria-expanded/aria-controls/aria-haspopup', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    const trigger = screen.getByRole('button', { name: 'Select model' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);

    const listbox = screen.getByRole('listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', listbox.id);
  });

  it('opening the dropdown focuses an option, and arrow keys move focus between options', async () => {
    const user = userEvent.setup();
    render(<ModelSelector />);

    await user.click(screen.getByRole('button', { name: 'Select model' }));

    expect(screen.getByRole('option', { name: 'Claude Sonnet 5' })).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Claude Opus 4.8' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Select model' })).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
