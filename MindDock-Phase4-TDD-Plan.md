# MindDock — Phase 4 TDD Plan
**Scope:** unlike the other three companion files, "Phase 4" in the main plan (`MindDock-Execution-Plan.md`) isn't a feature area with its own components — it's the 13-step build roadmap that sequences everything else. Most of what it touches is already covered:

| Roadmap step | Already tested in |
|---|---|
| Step 2 (Theme & App Shell) | Phase 1 TDD Plan |
| Step 5 (Provider Registry) | Phase 2 TDD Plan |
| Step 7 (Local Engine routing) | Phase 2 TDD Plan (Milestone A, test 9) |
| Step 8 (Chat Core streaming) | Phase 2 TDD Plan (Milestone D) |
| Step 9 (Reasoning Display) | Phase 2 TDD Plan (Milestone C + D test 2) |
| Step 10 (Artifact Preview) | Phase 1 TDD Plan (Milestone F) |
| Step 11 (Chat Persistence) | Phase 3 TDD Plan |

**What's actually left, and what this file covers:** Step 12 (Empty States, Polish, Error Handling) — the empty-state screen and the error-toast/retry system are real UI surface that no other companion file has claimed. Step 13 (Build & Package) gets the same treatment Phase 3 gave capability scoping: flagged as a manual/CI release check, not something to unit test here.

**Repo-state note before you start:** none of Milestone A or B's components exist yet (`App.tsx` today is just `ThemeProvider` + `AppShell`, no `ChatInput`, no empty-state screen, no toast system) — this file is fully greenfield, the same situation Phase 3's `chatRepository.ts` was in. Two things worth knowing before writing tests against APIs that don't exist yet:
1. `src/hooks/useChatSession.ts` (Phase 2) exposes `regenerate()`, not `reload()`. The main plan and casual descriptions of this feature sometimes borrow `reload()` from the Vercel AI SDK's own `useChat` hook naming convention, but MindDock's own hook already shipped with `regenerate()` — Milestone B below is written against the real name.
2. The routing-layer error types Milestone B's toasts need to distinguish already exist and are already tested: `MissingApiKeyError` (`src/lib/providerRegistry.ts`, covered by Phase 2 TDD Plan Milestone E test 1) and `EngineUnreachableError` (`src/lib/engineConnection.ts`, covered by Phase 2 TDD Plan Milestone E test 2). Milestone B should `instanceof`-check against these two classes directly, not re-derive error identity from a string message.

---

## 1. Milestone A — Empty state screen

1. `it('renders the centered wordmark and 4 suggested prompt chips when the active chat has no messages')`
2. `it('does not render once the active chat has at least one message')`
3. `it('clicking a suggested prompt chip submits that prompt through the same path ChatInput uses')` — assert it calls the shared submit function (i.e. the same `sendMessage` passed to/returned by `useChatSession`), not a parallel/duplicated send path that could drift out of sync with the real input box over time

---

## 2. Milestone B — Error toasts & retry

These render what the routing layer (Phase 2 TDD, Milestone E) already decided — don't re-test the routing logic here, only that the UI reacts to it correctly. Drive these tests by injecting a `useChatSession` (or a mock of it) whose `error` field is already set to an instance of `MissingApiKeyError` / `EngineUnreachableError` / a plain `Error`, not by re-running a real stream through `providerRegistry` or `engineConnection`.

1. `it('shows a "missing API key" toast when error is a MissingApiKeyError, with wording distinct from a generic failure')`
2. `it('shows an "engine unreachable" toast when error is an EngineUnreachableError, with wording distinct from the missing-key toast and from a generic network error')` — three visually/textually distinct states, not one generic "something went wrong"
3. `it('a mid-stream network failure (message.status === "error") shows a Retry button on the affected message')`
4. `it('clicking Retry calls regenerate() and replaces the previous assistant response, rather than calling sendMessage() and appending a new duplicate user turn')` — this is the most likely bug in this milestone: a naive "retry" implementation resends the prompt through `sendMessage()` as a fresh user turn instead of calling the hook's existing `regenerate()`, silently duplicating history. `useChatSession.regenerate()` already exists and already replaces the last assistant message (Phase 2 TDD Plan, Milestone D test 4) — this UI just has to call it, not reimplement it.
5. `it('two errors of the same type in quick succession show one toast, not a stack of duplicates')`
6. `it('a dismissed toast does not reappear for the same error instance if the component re-renders')`

---

## 3. Milestone C — Leftover placeholder content (an automatable check, not just a manual pass)

The main plan's Step 12 prompt says "remove any placeholder/mock content from earlier steps" — that's usually treated as a manual review, but it's cheap to make it a real test instead of trusting memory:

1. `it('no shipped component file contains a literal marker like __MINDDOCK_PLACEHOLDER__ left over from earlier scaffolding steps')` — implement as a small Vitest test that globs `src/**/*.{ts,tsx}` (excluding `*.test.ts(x)` and this file's own scaffolding-marker constant, if you keep one for the test to reference) and asserts none of them contain whichever literal marker string your placeholder content used during Steps 1–11

**Don't pick the literal word `PLACEHOLDER` as that marker.** It's not free of collisions: `src/lib/providerRegistry.ts` already ships `OLLAMA_PLACEHOLDER_API_KEY` and `LOCAL_ENGINE_PLACEHOLDER_API_KEY` — real, intentional constant names for Ollama/local-engine's dummy API key values (the AI SDK requires a non-empty `apiKey` string even though those two providers ignore it), not scaffolding debt. A marker check for bare `PLACEHOLDER` would fail on day one against already-correct, already-tested code. Use a token that can't collide with a legitimate identifier — `__MINDDOCK_PLACEHOLDER__` (as sketched above) or similarly unlikely-to-occur-naturally string, and pick it *before* Steps A/B below add anything that might need a temporary stub.

This one's worth having precisely because "remove placeholders" is the kind of instruction an AI coder can silently skip under time pressure, and a manual review pass is the easiest thing to shortcut when everything already looks fine at a glance.

---

## 4. What's *not* unit-testable here — Step 13, Build & Package

Same category as capability scoping in the Phase 3 file: bundle identifier correctness, icon presence, and a successful signed/unsigned build are properties of a real `tauri build` run, not something a jsdom/Vitest environment can meaningfully assert. Treat this as a release checklist, run once per platform target:

- [ ] `tauri.conf.json` bundle identifier is `com.minddock.app`, not a placeholder
- [ ] App icons are the final MindDock icon set (not the Tauri default), present at all required sizes
- [ ] `npm run tauri build` succeeds on the current OS with no warnings about missing capabilities
- [ ] First-run keychain permission prompt (macOS Keychain access dialog / Linux Secret Service) appears and is dismissible without crashing the app
- [ ] The capability-scoping E2E check noted in the Phase 3 file's section 4 is run at least once against this build, not just against dev builds

---

## 5. Suggested Order

```
Step A — Empty state screen. Write the 3 tests from Milestone A, then
implement. Wire the shared submit function from the same useChatSession
instance ChatInput uses — do not give the empty-state chips their own
copy of send logic.
```
```
Step B — Error toasts & retry. Write the 6 tests from Milestone B first —
particularly test 4 (Retry calls regenerate(), doesn't duplicate the user
message) — then implement the toast system, driving it off useChatSession's
existing `error` field and instanceof-checking MissingApiKeyError /
EngineUnreachableError directly. Don't re-implement routing-error detection
in the toast component; it already exists in Phase 2.
```
```
Step C — Placeholder-marker check. Pick one literal marker string (not the
bare word "placeholder" — see the collision note in Milestone C above) and
use it consistently in every placeholder/mock stub across Steps 1–11 (going
back to retrofit this into earlier steps if they used inconsistent
placeholder text — OLLAMA_PLACEHOLDER_API_KEY and
LOCAL_ENGINE_PLACEHOLDER_API_KEY are not scaffolding and should not be
touched). Write the glob-based test from Milestone C. Only then do the
actual removal pass — the test is what proves it's complete, not a visual
skim of the diff.
```
```
Step D — Work through the Step 13 checklist in section 4 above as a
manual release gate, once per target platform.
```

---

## 6. Guardrails

- Don't duplicate Phase 2's routing-error tests here — Milestone B tests that the **UI renders** the right toast for a given error state, assuming the routing layer already produced that state correctly (that assumption is what Phase 2's Milestone E protects).
- Milestone B test 4 (Retry semantics) is this file's equivalent of the other phases' pinned security/contract tests — a regression here silently corrupts chat history by duplicating a user turn, which is a worse failure mode than the retry simply not working. It should call the hook's real `regenerate()`, never a hand-rolled resend.
- Milestone C's marker check is a repo-wide invariant, not a per-component test — if it ever needs loosening (e.g. a legitimately named constant starts tripping it, the way `PLACEHOLDER` would have), fix the marker string, don't delete the test.
- If a future roadmap step beyond 13 gets added to the main plan, its tests belong in a new companion file, not folded into this one — keep the "which file covers which roadmap step" table at the top of this document current.
