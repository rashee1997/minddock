import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MissingApiKeyError } from '../lib/providerRegistry';
import { EngineUnreachableError } from '../lib/engineConnection';
import { useErrorToast } from './useErrorToast';

function rerenderWith(error: Error | null) {
  return renderHook(({ error: e }) => useErrorToast(e), { initialProps: { error } });
}

describe('useErrorToast', () => {
  it('shows a "missing API key" toast when error is a MissingApiKeyError, with wording distinct from a generic failure', () => {
    const { result } = rerenderWith(new MissingApiKeyError('openai'));

    expect(result.current.toast).not.toBeNull();
    expect(result.current.toast?.kind).toBe('missing-key');
    expect(result.current.toast?.message).toMatch(/api key/i);
  });

  it('shows an "engine unreachable" toast when error is an EngineUnreachableError, with wording distinct from the missing-key toast and a generic network error', () => {
    const { result } = rerenderWith(new EngineUnreachableError('http://localhost:11434/v1'));

    expect(result.current.toast).not.toBeNull();
    expect(result.current.toast?.kind).toBe('engine-unreachable');
    expect(result.current.toast?.message).toMatch(/engine/i);
    expect(result.current.toast?.message).not.toMatch(/api key/i);
  });

  it('shows a generic toast, distinct in wording, for an unrecognized error', () => {
    const { result } = rerenderWith(new Error('stream failed'));

    expect(result.current.toast?.kind).toBe('generic');
    expect(result.current.toast?.message).not.toMatch(/api key/i);
    expect(result.current.toast?.message).not.toMatch(/engine/i);
  });

  it('shows no toast when error is null', () => {
    const { result } = rerenderWith(null);

    expect(result.current.toast).toBeNull();
  });

  it('two errors of the same type in quick succession show one toast, not a stack of duplicates', () => {
    const { result, rerender } = renderHook(
      ({ error }: { error: Error | null }) => useErrorToast(error),
      { initialProps: { error: new MissingApiKeyError('openai') as Error | null } }
    );

    const firstToast = result.current.toast;
    rerender({ error: new MissingApiKeyError('openai') });

    expect(result.current.toast).not.toBeNull();
    expect(result.current.toast?.id).toBe(firstToast?.id);
  });

  it('a dismissed toast does not reappear for the same error instance if the component re-renders', () => {
    const error = new MissingApiKeyError('openai');
    const { result, rerender } = renderHook(
      ({ error: e }: { error: Error | null }) => useErrorToast(e),
      { initialProps: { error } }
    );

    expect(result.current.toast).not.toBeNull();
    act(() => result.current.dismiss());
    rerender({ error });

    expect(result.current.toast).toBeNull();
  });

  it('a genuinely new error of the same type after a dismissal shows a new toast', () => {
    const { result, rerender } = renderHook(
      ({ error }: { error: Error | null }) => useErrorToast(error),
      { initialProps: { error: new MissingApiKeyError('openai') as Error | null } }
    );

    act(() => result.current.dismiss());
    rerender({ error: new MissingApiKeyError('openai') });

    expect(result.current.toast).not.toBeNull();
  });
});
