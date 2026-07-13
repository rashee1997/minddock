import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useUiStore } from '../../stores/uiStore';
import { useModelRegistry } from './useModelRegistry';

const LISTBOX_ID = 'model-selector-listbox';

export function ModelSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const groups = useModelRegistry();
  const activeProvider = useUiStore((state) => state.activeProvider);
  const activeModel = useUiStore((state) => state.activeModel);
  const setActiveModel = useUiStore((state) => state.setActiveModel);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);

  const activeModelLabel =
    groups
      .flatMap((group) => group.models)
      .find((model) => model.id === activeModel)?.label ?? 'Select model';

  useEffect(() => {
    if (!isOpen) return;
    const activeOption = listboxRef.current?.querySelector<HTMLButtonElement>(
      '[role="option"][aria-selected="true"]'
    );
    const firstOption = listboxRef.current?.querySelector<HTMLButtonElement>(
      '[role="option"]'
    );
    (activeOption ?? firstOption)?.focus();
  }, [isOpen]);

  const closeAndRefocusTrigger = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleSelect = (provider: string, modelId: string) => {
    setActiveModel(provider, modelId);
    closeAndRefocusTrigger();
  };

  const getOptions = () =>
    Array.from(
      listboxRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []
    );

  const handleOptionKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const options = getOptions();
    const currentIndex = options.indexOf(event.currentTarget);

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        options[(currentIndex + 1) % options.length]?.focus();
        break;
      case 'ArrowUp':
        event.preventDefault();
        options[(currentIndex - 1 + options.length) % options.length]?.focus();
        break;
      case 'Home':
        event.preventDefault();
        options[0]?.focus();
        break;
      case 'End':
        event.preventDefault();
        options[options.length - 1]?.focus();
        break;
      case 'Escape':
        event.preventDefault();
        closeAndRefocusTrigger();
        break;
      default:
        break;
    }
  };

  return (
    <div data-testid="model-selector">
      <button
        type="button"
        ref={triggerRef}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={LISTBOX_ID}
        onClick={() => setIsOpen((open) => !open)}
      >
        {activeModelLabel}
      </button>
      {isOpen && (
        <div id={LISTBOX_ID} ref={listboxRef} role="listbox" aria-label="Models">
          {groups.map((group) => (
            <div key={group.provider}>
              <div>{group.label}</div>
              {group.models.map((model) => (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={
                    activeProvider === group.provider && activeModel === model.id
                  }
                  onClick={() => handleSelect(group.provider, model.id)}
                  onKeyDown={handleOptionKeyDown}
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
