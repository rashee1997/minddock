import { describe, expect, it } from 'vitest';
import { ARTIFACT_SANDBOX, buildPreviewDocument } from './buildPreviewDocument';

describe('buildPreviewDocument', () => {
  it("an HTML artifact's srcDoc contains the raw HTML unmodified", () => {
    const srcDoc = buildPreviewDocument({ kind: 'html', code: '<h1>Hi</h1>' });

    expect(srcDoc).toContain('<h1>Hi</h1>');
  });

  it("a React artifact's srcDoc references all three vendored scripts: react, react-dom, babel", () => {
    const srcDoc = buildPreviewDocument({
      kind: 'react',
      code: 'function App() { return null; }',
    });

    expect(srcDoc).toMatch(/react(?!-dom)[^"]*\.js/i);
    expect(srcDoc).toMatch(/react-dom[^"]*\.js/i);
    expect(srcDoc).toMatch(/babel[^"]*\.js/i);
  });

  it('a React artifact\'s srcDoc wraps the source in a <script type="text/babel"> block', () => {
    const srcDoc = buildPreviewDocument({
      kind: 'react',
      code: 'function App() { return null; }',
    });

    expect(srcDoc).toMatch(
      /<script type="text\/babel">[\s\S]*function App\(\) \{ return null; \}[\s\S]*<\/script>/
    );
  });

  it('the generated sandbox attribute is exactly "allow-scripts" - never includes allow-same-origin', () => {
    expect(ARTIFACT_SANDBOX).toBe('allow-scripts');
  });

  it('a React artifact that never defines "App" renders a fallback message instead of throwing', () => {
    const srcDoc = buildPreviewDocument({
      kind: 'react',
      code: 'const greeting = "no component here";',
    });

    expect(srcDoc).toContain("typeof App === 'function'");
    expect(srcDoc).toContain('Preview error');
  });
});
