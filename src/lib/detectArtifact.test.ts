import { describe, expect, it } from 'vitest';
import { detectArtifact } from './detectArtifact';

describe('detectArtifact', () => {
  it('returns {kind: "html", code} for a message containing a fenced ```html block', () => {
    const message = 'Here you go:\n```html\n<h1>Hi</h1>\n```\nEnjoy.';

    expect(detectArtifact(message)).toEqual({
      kind: 'html',
      code: '<h1>Hi</h1>',
    });
  });

  it('returns {kind: "react", code} for a fenced ```jsx or ```tsx block', () => {
    const jsxMessage = '```jsx\nfunction App() { return <div />; }\n```';
    const tsxMessage = '```tsx\nfunction App(): JSX.Element { return <div />; }\n```';

    expect(detectArtifact(jsxMessage)).toEqual({
      kind: 'react',
      code: 'function App() { return <div />; }',
    });
    expect(detectArtifact(tsxMessage)).toEqual({
      kind: 'react',
      code: 'function App(): JSX.Element { return <div />; }',
    });
  });

  it('returns null for a message with no html/jsx/tsx fenced block', () => {
    expect(detectArtifact('just plain text, no code at all')).toBeNull();
  });

  it('ignores fenced blocks of other languages, e.g. ```bash', () => {
    const message = '```bash\necho "hello"\n```';

    expect(detectArtifact(message)).toBeNull();
  });

  it('picks the last qualifying block when multiple exist', () => {
    // Decision: "last wins" - a streamed/revised answer's final code block
    // is the one the user actually wants previewed.
    const message = [
      '```html\n<p>draft one</p>\n```',
      'Actually, let me revise that:',
      '```html\n<p>final version</p>\n```',
    ].join('\n');

    expect(detectArtifact(message)).toEqual({
      kind: 'html',
      code: '<p>final version</p>',
    });
  });
});
