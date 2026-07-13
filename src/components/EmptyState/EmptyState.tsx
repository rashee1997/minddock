export interface EmptyStateProps {
  onSelectPrompt: (prompt: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Explain a complex topic simply',
  'Write and debug some code',
  'Draft an email',
  'Brainstorm ideas for a project',
];

export function EmptyState({ onSelectPrompt }: EmptyStateProps) {
  return (
    <div
      data-testid="empty-state"
      className="flex flex-1 flex-col items-center justify-center gap-6 px-6"
    >
      <h1 className="text-2xl font-semibold tracking-tight text-text-primary">MindDock</h1>
      <ul className="flex w-full max-w-md flex-col gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              onClick={() => onSelectPrompt(prompt)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-4 py-2.5 text-left text-sm text-text-primary hover:border-accent"
            >
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
