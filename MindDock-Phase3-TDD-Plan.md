# MindDock — Phase 3 TDD Plan
**Scope:** Section 4 ("PHASE 3: SECURE CLIENT STORAGE") of the main execution plan — the Rust keychain commands (4.3), the SQLite chat history schema and `chatRepository.ts` (4.2), the frontend wrappers (4.4), and a note on what capability scoping (4.5) can and can't be meaningfully unit tested. Companion file to `MindDock-Execution-Plan.md`, `MindDock-Phase1-TDD-Plan.md`, and `MindDock-Phase2-TDD-Plan.md` — same conventions.

**Repo-state note before you start:** unlike Phase 1 and 2, Phase 3 isn't starting from a blank slate on every front. `src/lib/keychain.ts` and `src/lib/keychain.test.ts` already exist — they were pulled forward during Phase 1's `SettingsPanel`/`ProviderKeyForm` step because that UI needed *something* to call, even before a real Rust backend existed. `src/lib/store.ts` (`getPersisted`/`setPersisted`) exists the same way, consumed by `useTheme.ts` and `Sidebar.tsx`. Neither has a `src-tauri/` Rust project behind it yet — there is no `Cargo.toml` in this repo as of this file being written. Two consequences:
1. The shipped frontend contract already diverged slightly from the main plan's illustrative code in 4.3/4.4 — the real `keychain.ts` calls `save_api_key` with a payload of `{ provider, apiKey }`, not `{ provider, key }`, and it lives at `src/lib/keychain.ts`, not `src/lib/tauri/keychain.ts`. This file specs the Rust side and the remaining frontend tests against the **already-shipped, already-tested** contract, not the main plan's illustrative snippet — don't "fix" `keychain.ts` to match 4.4 literally, that would be rewriting merged, working code to match a sketch.
2. Section 3 below is partially "write the tests we skipped," not "write the wrapper from scratch."

---

## 0. Split test strategy: Rust-native vs. TypeScript-native

Phase 1 and 2 were almost entirely TypeScript. Phase 3 is split roughly down the middle — the keychain commands are genuine Rust logic worth testing in Rust, while `chatRepository.ts` is TypeScript wrapping a plugin. Don't force Rust logic into a JS mock just to keep one test runner, and don't reimplement SQL logic in Rust tests when the actual query-building lives in TypeScript. Test each side in its native tool:

| Layer | Runner | What it actually verifies |
|---|---|---|
| `src-tauri/src/commands/keychain.rs` | `cargo test`, `keyring`'s mock credential store | Does the Rust command layer round-trip, overwrite, and no-op-delete correctly against a fake OS keychain |
| `src/lib/chatRepository.ts` | Vitest, mocking `@tauri-apps/plugin-sql`'s `Database` export | Does `chatRepository` build the right SQL and pass the right params — not whether the SQL plugin itself works |
| `src/lib/keychain.ts`, `src/lib/store.ts` | Vitest, `mockIPC` (Pattern A from Phase 1) | Do the thin `invoke()` wrappers send the right command/payload and normalize the right "empty" representation |
| `src-tauri/capabilities/default.json` (4.5) | Manual/E2E only, Step 13 of the main roadmap | Real IPC permission enforcement — not reproducible under `mockIPC`, see section 4 below |

---

## 1. Rust-side: `keychain.rs` (`cargo test`, no JS involved)

`keyring` ships a mock credential store specifically so client code can be tested without touching the real OS keychain (no macOS Keychain prompt, no Secret Service dependency in CI). Set it as the default store at the top of the test module:

```rust
// src-tauri/src/commands/keychain.rs (test module)
#[cfg(test)]
mod tests {
    use super::*;
    use keyring::{set_default_credential_builder, mock};

    fn setup() {
        set_default_credential_builder(mock::default_credential_builder());
    }

    #[test]
    fn save_then_get_returns_the_same_value() {
        setup();
        save_api_key("openai".into(), "sk-test-123".into()).unwrap();
        let result = get_api_key("openai".into()).unwrap();
        assert_eq!(result, Some("sk-test-123".into()));
    }
}
```

**Version note:** the example above uses the stable `keyring` crate API (`Entry::new`, `set_default_credential_builder`). If `Cargo.toml` ends up resolving to the newer `keyring-core` split (v4+), the equivalent mock setup is `keyring_core::set_default_store(keyring_core::mock::Store::new()?)` instead — check which major version actually resolved before copying either snippet verbatim.

**Naming note:** the command signatures below use `api_key: String` as the second parameter of `save_api_key`, not `key: String` as in the main plan's 4.3 sketch. This is deliberate, not a typo — the frontend contract already shipped as `{ provider, apiKey }` (see the repo-state note above), and Tauri's command macro binds a JS `apiKey` field to a Rust `api_key` parameter by default camelCase/snake_case matching. Keep the two sides in sync; `get_api_key`/`delete_api_key` only take `provider` so they're unaffected.

```rust
// src-tauri/src/commands/keychain.rs
use keyring::Entry;
use tauri::command;

const SERVICE: &str = "minddock";

#[command]
pub fn save_api_key(provider: String, api_key: String) -> Result<(), String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    entry.set_password(&api_key).map_err(|e| e.to_string())
}

#[command]
pub fn get_api_key(provider: String) -> Result<Option<String>, String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(pw) => Ok(Some(pw)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[command]
pub fn delete_api_key(provider: String) -> Result<(), String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    match entry.delete_credential() {
        Ok(_) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
```

**Tests to write first (all red):**

1. `save_then_get_returns_the_same_value` — round-trip for a single provider
2. `get_before_save_returns_none_not_an_error` — reading a key that was never set is a normal empty state, not a failure; this distinction matters because the frontend (Milestone C below) branches on it
3. `save_overwrites_an_existing_value_for_the_same_provider`
4. `delete_removes_the_value_so_a_subsequent_get_returns_none`
5. `delete_on_a_never_set_provider_does_not_error` — matches the `Ok(_) | Err(keyring::Error::NoEntry) => Ok(())` handling above — this test is what actually proves that match arm is correct, not just plausible-looking
6. `keys_for_different_providers_do_not_collide` — save under `"openai"` and `"anthropic"` with different values, assert each `get` returns its own value, not the other's
7. `service_name_is_fixed_and_not_derived_from_user_input` — assert the `SERVICE` constant (`"minddock"`) is what's actually used to construct the `Entry`, not something built from the `provider` argument — a narrow but real security-adjacent check: a provider string should never be able to influence which OS-level service namespace an entry lands in

Run with: `cargo test --manifest-path src-tauri/Cargo.toml`. No JS toolchain, no Vitest, no mocked IPC — this whole milestone runs faster and closer to the real thing than any JS-side mock of it could.

---

## 2. TypeScript-side: `chatRepository.ts` (Vitest, mocking the plugin module directly)

This file does not exist yet — it's greenfield, built in this phase from scratch, unlike section 3's wrappers. It belongs at `src/lib/chatRepository.ts`, next to `store.ts`, `keychain.ts`, and `providerRegistry.ts` (the flat `src/lib/` convention this repo already settled on, not the nested `src/lib/tauri/` layout the main plan originally sketched).

Unlike Phase 1/2's Tauri mocking (intercepting raw `invoke()` calls via `mockIPC`), the cleanest way to test `chatRepository.ts` is to mock `@tauri-apps/plugin-sql` itself — its `Database` default export — rather than guessing at the plugin's internal IPC command names. You're testing "does `chatRepository` build the right SQL and pass the right params," not "does the SQL plugin work" (that's the plugin's own test suite's job). `@tauri-apps/plugin-sql` isn't a dependency yet either — it needs adding to `package.json` alongside `nanoid` (for chat/message id generation) before this milestone starts.

```ts
import { vi } from 'vitest';

const mockDb = {
  execute: vi.fn().mockResolvedValue({ rowsAffected: 1, lastInsertId: 1 }),
  select: vi.fn().mockResolvedValue([]),
};

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: { load: vi.fn().mockResolvedValue(mockDb) },
}));
```

**Cross-phase seam worth flagging before you start:** `src/hooks/useChatSession.ts` (Phase 2) already defines its own minimal `ChatRepository` interface — `{ save: (message: ChatMessage) => Promise<void> }` — injected via `UseChatSessionOptions.chatRepository` and called once from `onFinish`. That shape is *not* the same as the six-function repository this milestone builds (`createChat` / `appendMessage` / `listChats` / `loadChat` / `deleteChat` / `searchChats`). Decide explicitly whether `chatRepository.ts` exports a small adapter that implements `useChatSession`'s `save()` in terms of `appendMessage()` (and, on the first message of a session, `createChat()`), or whether `useChatSession` gets updated to call the real module directly — don't let the two shapes silently coexist as unrelated "chat repository" concepts. Write that decision down as a comment or a short adapter test; don't leave it implicit.

**Tests to write first:**

`createChat()`:
1. `it('inserts a row into chats with the given title, provider, and model')`
2. `it('generates a nanoid for the chat id rather than requiring the caller to supply one')`

`appendMessage()`:
3. `it('inserts a row into messages with an incrementing sequence number within its chat')`
4. `it('stores the reasoning field as null when the response had no reasoning part')` — assert the actual param value passed to `execute`, not just that it didn't throw
5. `it('updates the parent chat\'s updated_at when a message is appended')` — this is easy to forget entirely, since it's a second statement beyond the obvious insert; write the test before the code so it can't be skipped

`listChats()` / `loadChat()`:
6. `it('listChats returns chats ordered by updated_at descending')` — assert the actual SQL string passed to `select` contains `ORDER BY updated_at DESC`, since this is exactly the kind of thing that's easy to get backwards (ascending shows the oldest chat first, which is wrong for a sidebar)
7. `it('loadChat returns messages ordered by sequence, not by insertion order or created_at')`

`deleteChat()`:
8. `it('deleting a chat removes it, and its messages via the schema\'s ON DELETE CASCADE, without a separate messages DELETE call from chatRepository')` — this test is specifically about not duplicating cleanup logic client-side that the schema already guarantees; if `chatRepository.ts` issues a manual `DELETE FROM messages WHERE chat_id = ?` in addition to `DELETE FROM chats WHERE id = ?`, that's redundant work masking a schema that isn't actually relied upon — this test should assert `execute` was called exactly once for a delete, not twice

`searchChats()`:
9. `it('search is case-insensitive')`
10. `it('an empty query returns the same result as listChats, not an empty array')` — a reasonable UX default worth pinning explicitly rather than leaving to whatever `LIKE '%%'` happens to do

---

## 3. TypeScript-side: `keychain.ts` and `store.ts` frontend wrappers (Vitest, Pattern A from Phase 1)

These are the thin `invoke()` wrappers — much simpler than `chatRepository.ts`, and testable with the same `mockIPC` pattern established in the Phase 1 file. As noted above, `src/lib/keychain.ts` and part of `src/lib/keychain.test.ts` already exist and already pass; the work here is filling the gaps, not starting cold.

`src/lib/keychain.test.ts` today covers a single combined test (`save`/`get`/`delete` all invoke the right commands with `{ provider, apiKey }`/`{ provider }` payloads — tests 1 and 3 below, already green). Tests 2 and 4 are genuinely missing and should be added as their own cases, not folded into the existing one, so a future failure points at the specific behavior that broke:

```ts
import { trackedMockIPC } from '../test/tauriMocks';
import { keychain } from './keychain';

test('get returns null, not undefined, when no key is set', async () => {
  trackedMockIPC((cmd) => {
    if (cmd === 'get_api_key') return null; // Rust side returns Option::None -> null over IPC
  });
  await expect(keychain.get('openai')).resolves.toBeNull();
});
```

`src/lib/store.ts` has no test file yet. It does **not** prefix keys with a namespace like `minddock:theme` — the main plan's original sketch assumed that shape, but the shipped implementation instead pins a single, fixed `STORE_PATH = 'settings.json'` and leaves key-naming (`THEME_PREFERENCE_KEY`, `SIDEBAR_COLLAPSED_KEY`, etc.) to each caller. That fixed path is itself the thing worth a regression test — if a future change accidentally routes some persisted values through a different store file, state silently fragments across two JSON files with no error.

1. `it('keychain.save invokes save_api_key with {provider, apiKey}')` — already covered by the existing combined test; keep it, don't duplicate
2. `it('keychain.get invokes get_api_key and returns null (not undefined, not throws) when no key is set')` — **missing, write this one**; pins the exact "empty" representation the rest of the app relies on, since `null` vs `undefined` vs a thrown error are three different things a caller has to handle differently
3. `it('keychain.delete invokes delete_api_key with {provider}')` — already covered by the existing combined test
4. `it('a rejected invoke() call (e.g. OS keychain access denied) propagates as a rejected promise, not a silently swallowed error')` — **missing, write this one**
5. `it('getPersisted/setPersisted always target the settings.json store path, regardless of key')` — pin `STORE_PATH` explicitly so a future change to it is a deliberate decision, not an accidental key-migration bug
6. `it('getPersisted returns null, not undefined, when plugin:store|get resolves to undefined')` — same "empty" normalization concern as keychain test 2, for the other wrapper
7. `it('setPersisted invokes plugin:store|set with {path, key, value}')`

---

## 4. What's not meaningfully unit-testable here — capability scoping (4.5)

Tauri's `capabilities/default.json` permission scoping is enforced by the Tauri runtime itself, between the webview and the Rust backend — there's no equivalent boundary to cross in a Vitest/jsdom environment (`mockIPC` bypasses the permission layer entirely, by design, since it fakes the backend rather than exercising the real IPC bridge). Writing a "test" that asserts a missing permission blocks a call would just be testing your own mock, not the real enforcement.

The correct verification for this part of Phase 3 is a manual or CI-driven E2E check (e.g., via `tauri-driver`, mentioned only as a pointer here since it's out of scope for this file): build the app for real, attempt an action that should be denied by a deliberately under-scoped capabilities file, and confirm it actually fails at the IPC layer. Treat this as a one-time build verification step in Step 13 (Build & Package) of the main roadmap, not an ongoing unit test.

---

## 5. Suggested Order

```
Step A — keychain.rs. Scaffold src-tauri/ if it doesn't exist yet (Cargo.toml,
main.rs, commands/keychain.rs per 4.3, adjusted to the api_key naming already
live on the frontend). Write all 7 Rust tests from section 1 first, using
keyring::mock. Run `cargo test` and confirm they fail for the right reason
before implementing anything beyond the command signatures.
```
```
Step B — chatRepository.ts. Add @tauri-apps/plugin-sql and nanoid as
dependencies. Write all 10 tests from section 2, mocking Database.load().
Pay particular attention to test 5 (updated_at bump on append) and test 8
(no redundant manual cascade delete) — both are easy to silently get wrong
in the implementation without a test ever failing to notice. Resolve the
ChatRepository adapter question (section 2's cross-phase seam note) before
wiring chatRepository.ts into useChatSession, not after.
```
```
Step C — keychain.ts and store.ts wrappers. Add the 2 missing keychain tests
and all 5 store.ts tests from section 3. The existing keychain.test.ts
combined test stays as-is; don't rewrite it to fit this file's phrasing if
it's already passing and asserting the same thing.
```
```
Step D — skip ahead to Step 13 in the main roadmap once you get there:
do the manual capabilities-scoping verification described in section 4
above as part of your build/package checklist, not as an automated test
in this suite.
```

---

## 6. Guardrails

- Don't mock `keyring` in TypeScript tests and don't mock `@tauri-apps/plugin-sql` in Rust tests — each side gets tested in its native runner with its native mocking tool. A "test" that mocks Rust behavior from the JS side is really just asserting your own assumptions about what Rust does, not verifying it.
- Section 2's test 8 (no redundant cascade delete) and section 1's test 7 (fixed service name) are the two tests in this phase closest in spirit to Phase 1's security-regression tests — they're guarding against a correct-looking implementation that quietly does more (or less) than the schema/design already guarantees. Don't loosen them during a refactor without a specific reason written down.
- Don't retrofit `src/lib/keychain.ts`'s already-shipped `{ provider, apiKey }` payload shape back to the main plan's `{ provider, key }` sketch just to match 4.4 literally — the sketch was illustrative, the shipped and tested contract is the source of truth now. If the two ever need to be reconciled, that's a deliberate rename with its own commit, not an incidental side effect of writing this phase's tests.
- If `local_engine.rs` (Step 7, Phase 2) ends up storing anything through `chatRepository.ts` or the keychain later, its tests belong in this file's sections, not duplicated in the Phase 2 file — keep storage-layer tests centralized here regardless of which phase's feature triggered them.
