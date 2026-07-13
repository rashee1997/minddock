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
    <div>
      <label htmlFor={inputId}>{provider} API key</label>
      <input
        id={inputId}
        type="password"
        value={apiKey}
        onChange={(event) => setApiKey(event.target.value)}
      />
      <button type="button" onClick={handleSave}>
        Save
      </button>
      <button type="button" onClick={handleDelete}>
        Delete
      </button>
      <button type="button" onClick={() => void handleTestConnection()}>
        Test Connection
      </button>
      {testStatus === 'success' && <span role="status">Connected</span>}
      {testStatus === 'error' && <span role="alert">Connection failed</span>}
    </div>
  );
}
