import { useState } from 'react';
import { useUiStore } from '../../stores/uiStore';
import { useModelRegistry } from './useModelRegistry';

export function ModelSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const groups = useModelRegistry();
  const activeProvider = useUiStore((state) => state.activeProvider);
  const activeModel = useUiStore((state) => state.activeModel);
  const setActiveModel = useUiStore((state) => state.setActiveModel);

  const activeModelLabel =
    groups
      .flatMap((group) => group.models)
      .find((model) => model.id === activeModel)?.label ?? 'Select model';

  const handleSelect = (provider: string, modelId: string) => {
    setActiveModel(provider, modelId);
    setIsOpen(false);
  };

  return (
    <div data-testid="model-selector">
      <button type="button" onClick={() => setIsOpen((open) => !open)}>
        {activeModelLabel}
      </button>
      {isOpen && (
        <div role="listbox" aria-label="Models">
          {groups.map((group) => (
            <div key={group.provider}>
              <div>{group.label}</div>
              {group.models.map((model) => (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={
                    activeProvider === group.provider && activeModel === model.id
                  }
                  onClick={() => handleSelect(group.provider, model.id)}
                >
                  {model.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
