import type { DetectedArtifact } from './detectArtifact';

/**
 * allow-scripts only - deliberately never allow-same-origin, which would
 * let artifact code read/write the host document and break the sandbox.
 */
export const ARTIFACT_SANDBOX = 'allow-scripts';

const VENDOR_REACT_SRC = '/vendor/react.production.min.js';
const VENDOR_REACT_DOM_SRC = '/vendor/react-dom.production.min.js';
const VENDOR_BABEL_SRC = '/vendor/babel.min.js';

export function buildPreviewDocument(artifact: DetectedArtifact): string {
  if (artifact.kind === 'html') {
    return artifact.code;
  }

  return `<!doctype html>
<html>
  <head>
    <script src="${VENDOR_REACT_SRC}"></script>
    <script src="${VENDOR_REACT_DOM_SRC}"></script>
    <script src="${VENDOR_BABEL_SRC}"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="text/babel">
${artifact.code}
      const __root = document.getElementById('root');
      if (typeof App === 'function') {
        ReactDOM.createRoot(__root).render(<App />);
      } else {
        __root.textContent = 'Preview error: this artifact does not export an "App" component.';
      }
    </script>
  </body>
</html>`;
}
