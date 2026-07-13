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
    <div data-testid="empty-state">
      <h1>MindDock</h1>
      <ul>
        {SUGGESTED_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button type="button" onClick={() => onSelectPrompt(prompt)}>
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
