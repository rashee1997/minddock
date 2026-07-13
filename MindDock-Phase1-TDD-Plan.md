# MindDock — Phase 1 TDD Plan
**Scope:** Section 2 ("PHASE 1: VISUAL FOUNDATION & CLEAN UI SHELL") of the main execution plan — theme system, app shell/layout, model selector shell, settings panel shell, and the live artifact preview primitives. This is a companion file to `MindDock-Execution-Plan.md`, not a replacement for it — component names, folder paths, and behavior specs below all match that document exactly.

**What's deliberately out of scope here:** live AI streaming (Phase 2), the Rust keychain commands themselves (Phase 3 — those get their own `#[cfg(test)]` Rust unit tests, briefly noted at the end), and the embedded local-engine sidecar (that's its own Step 7 with its own TDD pass once the Rust side exists to test against). Everything below is testable today, in isolation, with no backend running.

---

## 0. What "TDD" means for this phase, concretely

For every unit of work below: **write the test first, run it, watch it fail for the right reason (not a typo — an actual missing-implementation failure), then write the minimum code to make it pass, then refactor with the test suite green as your safety net.** Do not write implementation code and backfill tests afterward — that's not TDD, and it's specifically the failure mode this file exists to prevent when handing work to an AI coding assistant, which will happily skip straight to implementation unless told otherwise.

Test names should describe **behavior**, not implementation — `"applies dark theme when OS reports dark and preference is system"`, not `"calls document.documentElement.dataset.theme = 'dark'"`.

---

## 1. Testing Stack & Setup

| Package | Purpose |
|---|---|
| `vitest` | Test runner — Vite-native, so it shares config/transform with the actual app build, no separate Babel/webpack setup |
| `@vitest/ui` | Optional local test-results UI, not required for CI |
| `jsdom` | DOM environment for component tests |
| `@testing-library/react` | Render components and query them the way a user would (by role/text), not by implementation detail |
| `@testing-library/jest-dom` | Adds matchers like `toBeVisible()`, `toHaveAttribute()` |
| `@testing-library/user-event` | Simulates real click/keyboard interaction sequences, not raw DOM events |
| `@tauri-apps/api/mocks` | Ships as part of `@tauri-apps/api` (already a dependency) — provides `mockIPC`, `mockWindows`, `clearMocks` to fake the Tauri backend entirely in tests, no real Rust process involved |

```ts
// vite.config.ts (test block, added alongside the existing config)
export default defineConfig({
  // ...existing plugins/config
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
});
```

```ts
// src/test/setup.ts
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { clearMocks } from '@tauri-apps/api/mocks';

afterEach(() => {
  clearMocks(); // undo IPC/window mock state between tests — skipping this leaks state across tests
});
```

```json
// package.json scripts
{
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage"
}
```

**File convention:** tests are co-located, not in a separate stack-named folder — `ThemeToggle.tsx` sits next to `ThemeToggle.test.tsx`, `useTheme.ts` next to `useTheme.test.ts`, `detectArtifact.ts` next to `detectArtifact.test.ts`. This keeps a component and its behavioral contract visible in the same directory listing.

---

## 2. Mocking Tauri From Tests — the two patterns you'll reuse constantly

**Pattern A — mocking `invoke()` calls** (used for `plugin-store` get/set and, later, keychain commands):

```ts
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { invoke } from '@tauri-apps/api/core';
import { afterEach, expect, test } from 'vitest';

afterEach(() => clearMocks());

test('reads the persisted theme preference from the store', () => {
  mockIPC((cmd, payload) => {
    if (cmd === 'plugin:store|get') return 'dark';
  });
  // code under test calls invoke('plugin:store|get', ...) internally
});
```

**Pattern B — mocking window events** (used for `getCurrentWindow().onThemeChanged`, which is event-based, not a single invoke call):

```ts
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { emit } from '@tauri-apps/api/event';
import { afterEach, test, vi } from 'vitest';

afterEach(() => clearMocks());

test('follows a live OS theme change while in system mode', async () => {
  mockIPC(() => {}, { shouldMockEvents: true }); // enables listen/emit/unlisten simulation
  // ...render component / call hook in 'system' mode...
  await emit('tauri://theme-changed', 'dark'); // simulate the OS flipping to dark
  // ...assert document.documentElement.dataset.theme === 'dark'...
});
```

---

## 3. TDD Milestones

Each milestone lists the tests to write **first** (red), a one-line implementation note (green), and a refactor checklist item. Test names are given as literal `it(...)` strings — use them, or close paraphrases, so intent stays traceable back to this document.

### Milestone A — `useTheme.ts` (light / dark / system resolution, OS sync, persistence, no-flash)

**Write these tests first (all red):**
1. `it('defaults to system preference when no stored value exists')`
2. `it('applies data-theme="dark" when preference is system and OS reports dark')`
3. `it('applies data-theme="light" when preference is system and OS reports light')`
4. `it('an explicit light or dark preference ignores the OS value entirely')`
5. `it('subscribes to onThemeChanged only while preference is system')`
6. `it('unsubscribes from onThemeChanged when preference changes away from system')`
7. `it('updates data-theme live when an OS theme-changed event fires in system mode')` (Pattern B above)
8. `it('persists the preference value, not the resolved theme, to the store')` — this one is easy to get backwards; pin it explicitly
9. `it('window.show() is only called after the first theme resolution completes')` — regression test for the anti-flash requirement in the main plan; assert call order with `vi.fn()` + a shared array of call names, not just that both were called

**Then implement** `useTheme.ts` per section 2.3 of the main plan — resolve preference → apply `data-theme` → conditionally subscribe → show window.

**Refactor checklist:** hook has no direct DOM manipulation outside a single `applyTheme()` internal function (makes test 9's ordering assertion meaningful instead of incidental).

### Milestone B — `ThemeToggle.tsx`

1. `it('renders three options: Light, Dark, System')`
2. `it('clicking Dark calls setThemePreference("dark")')`
3. `it('the active preference has aria-pressed="true", others aria-pressed="false"')`
4. `it('is operable via keyboard: Tab focuses an option, Enter selects it')` — use `@testing-library/user-event`, not raw `fireEvent`, so this actually exercises real tab order

### Milestone C — `AppShell.tsx` / `Sidebar.tsx` / `TopBar.tsx` + right-column exclusivity

1. `it('sidebar renders expanded by default')`
2. `it('toggling the collapse button switches sidebar to icon-rail state')`
3. `it('collapsed state persists via the store and rehydrates on next mount')` (Pattern A)
4. `it('TopBar renders ModelSelector and a Settings trigger')`
5. `it('opening Settings while an artifact panel is open closes the artifact panel')`
6. `it('opening an artifact panel while Settings is open closes Settings')`
7. `it('uiStore.activeRightPanel only ever holds one of settings | artifact | none')` — write this as a pure store-logic test first, independent of any component, since the rule belongs to `uiStore.ts` not to the components that read it

**Implementation note:** tests 5–7 are why `activeRightPanel` should be a single enum-like field on `uiStore`, not two independent booleans (`settingsOpen` + `artifactOpen`) that could both be `true` by accident — let the tests catch that class of bug rather than a code review.

### Milestone D — `ModelSelector.tsx` (stubbed registry data — no live AI calls)

1. `it('renders models grouped by provider from the injected registry data')`
2. `it('renders a separate "Local" group distinct from cloud providers')`
3. `it('selecting a model updates uiStore.activeProvider and activeModel')`
4. `it('selecting a model closes the dropdown')`
5. `it('the active model is visually indicated when the dropdown is reopened')`

**Explicitly deferred to the Step 7 TDD pass (not here):** the inline local-model download-progress row and sidecar-spawn "Starting…" state — those depend on the Rust local engine existing, which Phase 1 doesn't build. Mock `useModelRegistry` here; don't build against the real hook yet.

### Milestone E — `SettingsPanel.tsx` / `ProviderKeyForm.tsx`

1. `it('is closed by default')`
2. `it('opens when uiStore.activeRightPanel === "settings"')`
3. `it('clicking Save calls keychain.save(provider, enteredValue)')` (Pattern A, assert the `invoke` mock was called with the right command + payload shape)
4. `it('clicking Delete calls keychain.delete(provider) and clears the input')`
5. `it('the API key input is masked (type="password" or equivalent)')` — small test, but it's a security-relevant regression worth pinning permanently
6. `it('Test Connection shows a success state on a 200 response and an error state otherwise')` — mock `fetch`, not a real network call

### Milestone F — Live Artifact Preview primitives

This is the most naturally TDD-friendly part of Phase 1 — `detectArtifact.ts` and `buildPreviewDocument.ts` are pure functions with no DOM and no Tauri dependency. Write their full test suites before touching `ArtifactPanel.tsx` at all.

**`detectArtifact.ts`:**
1. `it('returns {kind: "html", code} for a message containing a fenced ```html block')`
2. `it('returns {kind: "react", code} for a fenced ```jsx or ```tsx block')`
3. `it('returns null for a message with no html/jsx/tsx fenced block')`
4. `it('ignores fenced blocks of other languages, e.g. ```bash')`
5. `it('picks a single, explicitly-defined block when multiple qualifying blocks exist')` — **decide the behavior (first match vs. last match) before writing this test, then let the test pin whichever you chose** — this is exactly the kind of ambiguous case that should never be resolved silently by whichever behavior the AI coder happened to write first

**`buildPreviewDocument.ts`:**
6. `it('an HTML artifact\'s srcDoc contains the raw HTML unmodified')`
7. `it('a React artifact\'s srcDoc references all three vendored scripts: react, react-dom, babel')`
8. `it('a React artifact\'s srcDoc wraps the source in a <script type="text/babel"> block')`
9. `it('the generated sandbox attribute is exactly "allow-scripts" — never includes allow-same-origin')` — string equality, not `.toContain()`; this is a security invariant from the main plan (3.4) worth protecting with a test that can't pass on a near-miss

**`ArtifactPanel.tsx` / `ArtifactFrame.tsx` / `ArtifactCodeView.tsx`:**
10. `it('defaults to the Preview tab')`
11. `it('clicking Code shows ArtifactCodeView and hides the iframe')`
12. `it('the rendered iframe\'s sandbox attribute equals "allow-scripts"')` — same invariant as test 9, now asserted at the component/DOM level too, since that's the layer that actually ships to a user
13. `it('opening an artifact closes SettingsPanel if it was open')` — same exclusivity rule as Milestone C, verified from the artifact-panel side

---

## 4. Suggested Order (feed to your AI coder one at a time, same convention as the main plan)

```
Step A — Test harness only. Install vitest, @vitest/ui, jsdom,
@testing-library/react, @testing-library/jest-dom, @testing-library/user-event.
Add the vite.config.ts test block and src/test/setup.ts exactly as shown in
section 1 of this document. Add the three package.json scripts. Write and
pass one trivial smoke test to confirm the harness works before touching
any real feature.
```
```
Step B — useTheme.ts. Write all 9 tests from Milestone A first, confirm
they fail for the right reason, then implement the hook per section 2.3 of
MindDock-Execution-Plan.md until all 9 pass.
```
```
Step C — ThemeToggle.tsx. Write the 4 tests from Milestone B, then implement.
```
```
Step D — AppShell/Sidebar/TopBar + the activeRightPanel exclusivity logic
in uiStore.ts. Write the 7 tests from Milestone C — including the pure
store-logic test — before any component code.
```
```
Step E — ModelSelector.tsx against a mocked useModelRegistry. Write the 5
tests from Milestone D, then implement.
```
```
Step F — SettingsPanel.tsx + ProviderKeyForm.tsx. Write the 6 tests from
Milestone E — including the masked-input and Test Connection tests — then
implement, using mockIPC for the keychain calls.
```
```
Step G — detectArtifact.ts and buildPreviewDocument.ts. Write all 9 pure-
function tests from Milestone F first — these have zero DOM/Tauri
dependency, so there's no excuse to skip red-green-refactor discipline
here. Implement only after the tests exist and fail correctly.
```
```
Step H — ArtifactPanel.tsx, ArtifactFrame.tsx, ArtifactCodeView.tsx. Write
the remaining 4 component-level tests from Milestone F, paying particular
attention to test 12 (the sandbox attribute assertion) — then implement.
```
```
Step I — Run `npm run test:coverage`. Target meaningful coverage on
src/lib/ and src/hooks/ (these are pure logic — low coverage here means
untested logic, not an acceptable gap). Component coverage is best-effort;
100% isn't the goal, catching behavioral regressions is.
```

---

## 5. Guardrails worth restating to whichever AI coder executes this

- **No implementation before a failing test exists for it.** If a step's diff contains both new tests and new implementation code in a way that couldn't have been run red first, that's a sign the discipline slipped — ask for it to be redone in the correct order.
- Test names describe **behavior**, not internals — a passing renamed-variable refactor shouldn't require rewriting test names.
- Tests 9 and 12 (sandbox attribute) and test 8 in Milestone F are **security regression tests** — they should never be deleted or loosened during a refactor pass, only strengthened.
- Once real chat messages exist (Phase 2, Step 8 in the main roadmap), `detectArtifact.ts` gets integration-level tests against real streamed message objects — the unit tests here stay as-is; that's additive, not a replacement.

**Note on the Rust side:** `keychain.rs` and (once built) `local_engine.rs` deserve their own Rust-native TDD pass using `#[cfg(test)] mod tests { ... }` and `cargo test` — a Rust unit test can call `save_api_key`/`get_api_key`/`delete_api_key` directly without going through Tauri's IPC layer at all. That's a separate, smaller companion file if you want one; it's out of scope here since this file is specifically the JS/TS-side Phase 1 work.
