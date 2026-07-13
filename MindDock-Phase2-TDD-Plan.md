# MindDock — Phase 2 TDD Plan
**Scope:** Section 3 ("PHASE 2: UNIVERSAL ROUTING WITH VERCEL AI SDK") of the main execution plan — the provider registry (3.1), runtime routing flow (3.2), reasoning-option handling (3.3), and the frontend/TS side of the embedded local engine (3.4). Companion file to `MindDock-Execution-Plan.md` and `MindDock-Phase1-TDD-Plan.md` — same conventions, same component/function names.

**Out of scope here:** Phase 1 UI shell (already covered), the Rust-side `local_engine.rs` sidecar lifecycle (Rust-native `cargo test` pointer at the end, same treatment as `keychain.rs` got in the Phase 1 file), and Phase 3 storage mechanics themselves (reused here only as a mock, via the Pattern A convention from Phase 1).

---

## 0. The one architectural decision this file is built around

Phase 2 has two genuinely different things to test, and conflating them into one giant "mock everything and hope" test is the single easiest way to make this phase's test suite worthless:

1. **Routing logic** — "given a `providerId`, does `buildLanguageModel` call the right factory function with the right config?" This has nothing to do with streaming or tokens. Test it by mocking the **provider factory modules** (`@ai-sdk/openai`, etc.) and asserting on how they were called.
2. **Streaming behavior** — "given *some* language model, does `useChatSession` correctly accumulate deltas, handle reasoning parts, stop, regenerate, and persist?" This has nothing to do with which provider was chosen. Test it against a **`MockLanguageModelV3`** directly, bypassing `providerRegistry` entirely.

Keep these two categories in separate test files. If a test for `useChatSession` needs to know or care which provider is active, that's a sign the test drifted into routing territory and should be split.

---

## 1. Testing Stack Additions (on top of the Phase 1 harness)

| Package | Purpose |
|---|---|
| `ai/test` | Ships with the `ai` package (already a dependency) — provides `MockLanguageModelV3`, the current mock model class. **Note:** older tutorials reference `MockLanguageModelV1`/`V2` — those were removed when the SDK moved to the V3 model spec; using them will fail to import. Use `MockLanguageModelV3`. |
| `simulateReadableStream` (from `ai`) | Builds a deterministic, delay-free `ReadableStream` of stream chunks for `doStream` to return — this is what makes streaming tests fast and non-flaky instead of racing real timers |

```ts
// Minimal shape of a streaming test — the pattern every Milestone D test builds on
import { streamText, simulateReadableStream } from 'ai';
import { MockLanguageModelV3 } from 'ai/test';

const model = new MockLanguageModelV3({
  doStream: async () => ({
    stream: simulateReadableStream({
      chunks: [
        { type: 'text-delta', id: 't1', delta: 'Hello' },
        { type: 'text-delta', id: 't1', delta: ', world!' },
        { type: 'finish', finishReason: { unified: 'stop', raw: undefined } },
      ],
      // leave initialDelayInMs / chunkDelayInMs unset (defaults to 0) — non-zero
      // delays here just make the test slower without testing anything extra
    }),
  }),
});
```

---

## 2. Milestones

### Milestone A — `providerRegistry.ts` routing logic

Mock the provider factory modules directly — don't try to run a real model through this layer.

```ts
import { vi } from 'vitest';
vi.mock('@ai-sdk/openai', () => ({ createOpenAI: vi.fn(() => vi.fn()) }));
vi.mock('@ai-sdk/anthropic', () => ({ createAnthropic: vi.fn(() => vi.fn()) }));
// ...same for @ai-sdk/deepseek, @ai-sdk/google
```

1. `it('routes "openai" to createOpenAI with the given apiKey')`
2. `it('routes "anthropic" to createAnthropic with the given apiKey')`
3. `it('routes "deepseek" to createDeepSeek with the given apiKey')`
4. `it('routes "google" to createGoogleGenerativeAI with the given apiKey')`
5. `it('routes "ollama" to createOpenAI with baseURL defaulting to http://localhost:11434/v1')`
6. `it('routes "ollama" to createOpenAI with a non-empty placeholder apiKey, since the SDK requires one even though Ollama ignores it')`
7. `it('a custom ollamaBaseUrl in ResolvedKeys overrides the default')`
8. `it('throws a recognizable error for an unknown providerId')`
9. `it('routes "local" to createOpenAI pointed at the local engine sidecar baseURL')` — **write this test now, mark it skipped (`it.skip` / `it.todo`) until Step 7's `local_engine.rs` exists to provide a real port**, so the contract is documented even before the backend exists, and un-skip it the moment Step 7 lands

### Milestone B — `useModelRegistry.ts` (static catalog + dynamic local models)

Mock `fetch`, never hit a real network call.

1. `it('includes every static catalog entry for OpenAI, Anthropic, DeepSeek, and Google')`
2. `it('fetches {ollamaBaseUrl}/models and merges results into a "Local" group')`
3. `it('falls back to just the static catalog when the Ollama fetch fails or times out')` — this is a resilience requirement, not an edge case: a user without Ollama running should never see a broken model list, just a shorter one
4. `it('does not list the same model twice if it appears in both the static catalog and a dynamic fetch')` — decide the de-dupe key (model id? provider+id pair?) before writing this test, then let the test pin the decision
5. `it('a slow/hanging fetch does not block cloud models from appearing')` — use a fetch mock that never resolves within the test's timeframe and assert cloud entries are still returned; this catches an easy but nasty regression where one `await` blocks the whole registry

### Milestone C — Reasoning support detection (3.3)

The AI SDK's top-level `reasoning` option auto-maps per-provider, so there's no custom mapping code to test — but **whether to send it at all** is app logic, and that's exactly the kind of small pure function TDD is good at protecting.

1. `it('modelSupportsReasoning returns true for known reasoning-capable model IDs')` — pin the actual list you're using (e.g. `deepseek-reasoner`, a Gemini thinking-variant ID, a local reasoning-capable GGUF) as literal test cases, not a vague "some models"
2. `it('modelSupportsReasoning returns false for standard non-reasoning models')`
3. `it('streamText is called with reasoning: undefined — not omitted vs. not "low" — when the active model does not support it')` — be precise about which of "field absent" vs "field explicitly undefined" your code produces, since these can behave differently depending on how the call site spreads options; write the test against whichever you actually chose

### Milestone D — `useChatSession.ts` streaming behavior (decoupled from routing — use `MockLanguageModelV3` directly)

1. `it('accumulates streamed text-delta chunks into a growing assistant message')`
2. `it('a reasoning-type stream part is exposed as a distinct field from the final text, not concatenated into it')` — this is the contract `ReasoningBlock.tsx` (Phase 1) depends on; get it wrong here and that component silently breaks
3. `it('stop() aborts an in-flight stream without throwing or corrupting the partial message')`
4. `it('regenerate() re-sends the last user message and replaces the previous assistant response, not appends a second one')`
5. `it('onFinish persists the completed message via chatRepository exactly once')` — mock `chatRepository.save`, assert call count, not just that it was called
6. `it('a stream error (mock doStream throwing) surfaces a catchable error state, not an unhandled rejection')` — test this by making `doStream` reject in the mock model and asserting the hook's error state, not a thrown exception out of the hook itself

### Milestone E — Routing-level error/resilience states

These live in the routing layer, not in Step 12's UI polish — the UI just renders what this layer already decided.

1. `it('selecting a cloud provider with no saved key throws/returns a recognizable "missing key" error before any network call is attempted')` — assert no `fetch`/`invoke` happened, not just that an error appeared; a real request going out with an empty key is a worse bug than the error message being slightly off
2. `it('a local engine/Ollama connection failure surfaces an "engine unreachable" error distinct from a generic network error')` — the UI needs to tell these apart to show "start Ollama" vs. "check your connection"

---

## 3. Suggested Order

```
Step A — providerRegistry.ts. Write all 9 tests from Milestone A first
(test 9 as it.skip until Step 7 exists), mocking the @ai-sdk/* factory
imports directly. Implement per section 3.1 of MindDock-Execution-Plan.md
until all non-skipped tests pass.
```
```
Step B — useModelRegistry.ts. Write the 5 tests from Milestone B, mocking
fetch. Pay particular attention to test 3 (offline fallback) and test 5
(slow fetch doesn't block cloud models) — these are the two most likely to
be skipped by an AI coder racing to green, and they're the two that
actually matter to a real user.
```
```
Step C — reasoning support detection. Write the 3 tests from Milestone C,
pinning your actual reasoning-capable model ID list as literal test data.
```
```
Step D — useChatSession.ts. Write all 6 tests from Milestone D using
MockLanguageModelV3 + simulateReadableStream, entirely decoupled from
providerRegistry. Implement per the runtime flow in section 3.2.
```
```
Step E — routing-level error states. Write the 2 tests from Milestone E,
then implement the guard logic (fail fast on missing key, distinguish
engine-unreachable from generic network errors).
```
```
Step F — once Step 7 (local_engine.rs) exists in the main roadmap, come
back and un-skip Milestone A's test 9, and add the Rust-side lifecycle
tests noted in section 4 below.
```

---

## 4. Guardrails

- **Never let a routing test and a streaming test share a mock setup.** If you find yourself mocking both `@ai-sdk/openai` and `MockLanguageModelV3` in the same test file, that's the conflation this file's section 0 warns against — split the file.
- Milestone D test 2 (reasoning as a distinct field) is a **contract test for Phase 1's `ReasoningBlock.tsx`**, not just a Phase 2 concern — if it changes shape, that's a cross-phase breaking change and should be treated with the same weight as the security-regression tests in the Phase 1 file.
- Milestone E test 1 (no network call on missing key) should be asserted the same way the Phase 1 file asserts the sandbox attribute — by checking that the call *didn't happen*, not just that an error string appeared. A UI that shows the right error message while still leaking a request with an empty key is a bug the test would otherwise miss entirely.

**Note on the Rust side:** once Step 7 builds `local_engine.rs`, it deserves the same Rust-native `#[cfg(test)]` / `cargo test` treatment the Phase 1 file pointed at for `keychain.rs` — specifically: a test that starting the sidecar twice doesn't spawn two processes, a test that the idle watchdog actually kills the process after the configured timeout (using a short timeout override in the test, not the real 10 minutes), and a test that `RunEvent::Exit` reliably kills a running sidecar. That's a good candidate for its own short companion file once the Rust code exists to test against — not written speculatively here.
