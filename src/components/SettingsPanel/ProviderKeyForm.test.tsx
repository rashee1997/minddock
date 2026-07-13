import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackedMockIPC } from '../../test/tauriMocks';
import { ProviderKeyForm } from './ProviderKeyForm';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProviderKeyForm', () => {
  it('clicking Save calls keychain.save(provider, enteredValue)', async () => {
    const calls = trackedMockIPC(() => undefined);
    const user = userEvent.setup();
    render(<ProviderKeyForm provider="anthropic" />);

    await user.type(screen.getByLabelText('anthropic API key'), 'sk-test-123');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const saveCall = calls.find((c) => c.cmd === 'save_api_key');
    expect(saveCall).toBeDefined();
    expect(saveCall!.payload).toMatchObject({
      provider: 'anthropic',
      apiKey: 'sk-test-123',
    });
  });

  it('clicking Delete calls keychain.delete(provider) and clears the input', async () => {
    const calls = trackedMockIPC(() => undefined);
    const user = userEvent.setup();
    render(<ProviderKeyForm provider="anthropic" />);

    const input = screen.getByLabelText('anthropic API key');
    await user.type(input, 'sk-test-123');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    const deleteCall = calls.find((c) => c.cmd === 'delete_api_key');
    expect(deleteCall).toBeDefined();
    expect(deleteCall!.payload).toMatchObject({ provider: 'anthropic' });
    expect(input).toHaveValue('');
  });

  it('the API key input is masked (type="password" or equivalent)', () => {
    render(<ProviderKeyForm provider="anthropic" />);

    expect(screen.getByLabelText('anthropic API key')).toHaveAttribute(
      'type',
      'password'
    );
  });

  it('Test Connection shows a success state on a 200 response and an error state otherwise', async () => {
    trackedMockIPC(() => undefined);
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false });
    vi.stubGlobal('fetch', fetchMock);

    render(<ProviderKeyForm provider="anthropic" />);
    await user.type(screen.getByLabelText('anthropic API key'), 'sk-test-123');

    await user.click(screen.getByRole('button', { name: 'Test Connection' }));
    expect(await screen.findByText('Connected')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Test Connection' }));
    expect(await screen.findByText('Connection failed')).toBeInTheDocument();
  });
});
