import { useState } from 'react';
import { keychain } from '../../lib/keychain';
import { getProviderTestUrl } from '../../lib/providerRegistry';
import { testProviderConnection } from '../../lib/testProviderConnection';

export interface ProviderKeyFormProps {
  provider: string;
}

type TestStatus = 'idle' | 'testing' | 'success' | 'error';

export function ProviderKeyForm({ provider }: ProviderKeyFormProps) {
  const [apiKey, setApiKey] = useState('');
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  const inputId = `${provider}-api-key`;

  const handleSave = () => {
    void keychain.save(provider, apiKey);
  };

  const handleDelete = () => {
    void keychain.delete(provider);
    setApiKey('');
  };

  const handleTestConnection = async () => {
    setTestStatus('testing');
    const success = await testProviderConnection(getProviderTestUrl(provider), apiKey);
    setTestStatus(success ? 'success' : 'error');
  };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border-subtle bg-bg-primary p-3">
      <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
        {provider} API key
      </label>
      <input
        id={inputId}
        type="password"
        value={apiKey}
        onChange={(event) => setApiKey(event.target.value)}
        className="rounded-md border border-border-subtle bg-bg-elevated px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg hover:opacity-90"
        >
          Save
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="rounded-md border border-border-subtle px-3 py-1.5 text-sm text-text-secondary hover:bg-bg-elevated hover:text-text-primary"
        >
          Delete
        </button>
        <button
          type="button"
          onClick={() => void handleTestConnection()}
          className="rounded-md border border-border-subtle px-3 py-1.5 text-sm text-text-secondary hover:bg-bg-elevated hover:text-text-primary"
        >
          Test Connection
        </button>
        {testStatus === 'success' && (
          <span role="status" className="text-sm text-success">
            Connected
          </span>
        )}
        {testStatus === 'error' && (
          <span role="alert" className="text-sm text-danger">
            Connection failed
          </span>
        )}
      </div>
    </div>
  );
}
