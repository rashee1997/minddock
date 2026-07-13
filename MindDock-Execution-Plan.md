# MindDock — Execution & Architecture Plan
**Stack:** Tauri v2 (Rust) + React 19 + TypeScript + Tailwind CSS + Vercel AI SDK 7
**Target:** Msty-style, distraction-free, hybrid cloud/local AI chat client

**Naming convention used throughout this plan:** the project root, Rust service identifiers, and bundle IDs are branded as `minddock` — never named after the underlying stack (no `tauri-app`, `ai-desktop-client`, `react-app`, etc.). The one required exception is the `src-tauri/` folder itself, which is a fixed Tauri v2 convention the CLI expects — that's a framework requirement, not a branding choice, so it's left as-is.

---

## RESEARCH NOTES (verified live, July 2026 — read before you build)

Three assumptions in the original brief need correcting before any code is written:

1. **No separate Ollama package needed.** Ollama exposes a built-in OpenAI-compatible endpoint at `http://localhost:11434/v1` (chat completions, streaming, tools, vision, and — per Ollama's own docs — even undocumented `reasoning`/`reasoning_effort` fields for thinking-capable local models). That means the same `@ai-sdk/openai` provider already used for cloud OpenAI can be pointed at Ollama with a custom `baseURL` and a throwaway `apiKey` string — no `ollama-ai-provider-v2` or any other community package required. One fewer dependency to track for AI SDK compatibility over time, and one fewer provider code path to maintain. Two known gaps to be aware of: (a) context size (`num_ctx`) isn't settable through this endpoint — it requires a Modelfile — so MindDock won't be able to expose a context-length slider for local models without a separate mechanism; (b) the `reasoning`/`reasoning_effort` fields work but aren't officially documented by Ollama yet, so treat local-model reasoning support as "works today, worth re-checking on Ollama upgrades."
2. **`@ai-sdk/deepseek` is official** and current (v3.x) — it has first-class `reasoning`/`reasoningEffort` support for `deepseek-reasoner` / DeepSeek-V4 thinking mode. No workaround needed there.
3. **`@ai-sdk/google` is official** and current (v4.x) — covers Gemini via the Gemini Developer API. Exposes a ready-to-use `google(modelId)` function plus a `createGoogleGenerativeAI({ apiKey })` factory for explicit key injection (needed here since keys come from the OS keychain per-user, not from an env var). Gemini's reasoning models work with the same top-level AI SDK 7 `reasoning` option as DeepSeek.
4. **Stronghold is being phased toward deprecation** as Tauri's recommended secrets vault. The current Tauri team guidance (per the tauri-apps GitHub discussions) is: Stronghold works but is painful and doesn't touch the OS keychain; for desktop secrets like API keys, the better-supported pattern in 2026 is **OS-native keychain access via a Rust `keyring` crate command**, with `tauri-plugin-store` used only for *non-secret* UI preferences (theme, layout state, last-used model). Phase 4 below reflects this — plain Stronghold-only advice found in older tutorials is now second-choice.

Everything below assumes AI SDK 7 syntax (`reasoning: 'high'` top-level option, `stopWhen` for tool loop control — AI SDK 7 defaults to a single generation step, unlike v4/v5 `maxSteps`).

---

## 1. TECHNICAL STACK COMPONENTS & RESEARCH VERIFICATION

### 1.1 Core Dependencies

**Frontend / JS (`package.json`)**
| Package | Purpose |
|---|---|
| `react@19`, `react-dom@19` | UI runtime |
| `typescript` | Type safety across the whole app |
| `tailwindcss@4`, `@tailwindcss/vite` | Utility-first styling, Vite-native v4 pipeline |
| `ai` | AI SDK 7 Core — `streamText`, `generateText`, message types |
| `@ai-sdk/react` | `useChat` hook and client-side stream state management |
| `@ai-sdk/openai` | Official OpenAI provider |
| `@ai-sdk/anthropic` | Official Anthropic provider |
| `@ai-sdk/deepseek` | Official DeepSeek provider (reasoning/thinking-mode support) |
| `@ai-sdk/google` | Official Google provider — Gemini models via the Gemini Developer API |
| `zod` | Schema validation for tool calls / settings forms |
| `lucide-react` | Icon set matching the minimal Msty aesthetic |
| `zustand` | Lightweight global state (active chat, active model, sidebar state) — simpler than Context for this app's size |
| `react-markdown` + `remark-gfm` | Render assistant markdown responses (code blocks, tables) |
| `shiki` or `react-syntax-highlighter` | Code block syntax highlighting inside chat |
| `@tauri-apps/api` | JS↔Rust bridge (core v2 APIs) |
| `@tauri-apps/plugin-store` | Local key-value store for **non-secret** settings/preferences |
| `@tauri-apps/plugin-fs` | File access (export chats, import config) |
| `@tauri-apps/plugin-sql` | SQLite database for chat history — persistent, queryable, local-only |
| `@tauri-apps/plugin-dialog` | Native open/save dialogs |
| `@tauri-apps/plugin-os` | Detect OS for platform-specific styling (traffic-light spacing on macOS, etc.) |
| `nanoid` | Generate chat/message IDs |
| `@babel/standalone` | In-browser JSX/TSX → JS transpilation for live React artifact previews — no build step or dev server needed at runtime, works fully offline |

**Backend / Rust (`src-tauri/Cargo.toml`)**
| Crate | Purpose |
|---|---|
| `tauri` (v2) | Application runtime/shell |
| `tauri-plugin-store` | Rust side of the JS store plugin |
| `tauri-plugin-fs` | Filesystem plugin |
| `tauri-plugin-sql` | Rust side of the SQLite database plugin — chat history storage (requires `features = ["sqlite"]` in Cargo.toml; the plugin also supports MySQL/Postgres behind other feature flags, which MindDock doesn't need) |
| `tauri-plugin-dialog` | Native dialogs |
| `tauri-plugin-os` | OS detection |
| `tauri-plugin-shell` | Manages the `llama-server` sidecar process for the embedded local engine (start/stop, idle watchdog) — see section 3.4 |
| `keyring` | **Cross-platform OS keychain access** (macOS Keychain, Windows Credential Manager, Linux Secret Service/libsecret) — this is what actually secures API keys, invoked via a custom Tauri command, not a JS plugin |
| `serde`, `serde_json` | Serialization for Tauri commands |

> Do **not** add `tauri-plugin-stronghold` unless you specifically want an encrypted local vault file as a *second* layer. For this app, OS keychain via `keyring` is simpler, has no master-password UX to design, and is what most production Tauri apps ship in 2026.

### 1.2 Complete Folder Architecture

```
minddock/
├── src-tauri/
│   ├── src/
│   │   ├── main.rs                  # App entrypoint, plugin registration
│   │   ├── commands/
│   │   │   ├── mod.rs
│   │   │   ├── keychain.rs          # save_api_key / get_api_key / delete_api_key commands
│   │   │   ├── ollama_probe.rs      # check if local Ollama server is running
│   │   │   └── local_engine.rs      # llama-server sidecar lifecycle: start/stop, idle watchdog, exit cleanup
│   │   └── lib.rs
│   ├── migrations/
│   │   └── 0001_init.sql            # chats + messages tables, registered via Migration struct in main.rs — see section 4.2
│   ├── capabilities/
│   │   └── default.json             # Tauri v2 permission scopes (store, fs, dialog, sql, custom commands)
│   ├── icons/
│   ├── Cargo.toml
│   └── tauri.conf.json
│
├── src/
│   ├── main.tsx                     # React entrypoint
│   ├── App.tsx                      # Root layout shell (3-column frame)
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx          # Collapsible chat history list
│   │   │   ├── SidebarHeader.tsx    # "New Chat" button, search
│   │   │   ├── TopBar.tsx           # Model selector, window controls
│   │   │   └── AppShell.tsx         # Grid wrapper for 3-column layout
│   │   │
│   │   ├── chat/
│   │   │   ├── ChatWindow.tsx       # Message list + scroll anchor
│   │   │   ├── MessageBubble.tsx    # Single message (user/assistant)
│   │   │   ├── ReasoningBlock.tsx   # Collapsible <think> / reasoning steps (DeepSeek R-series)
│   │   │   ├── MarkdownRenderer.tsx # react-markdown wrapper w/ code highlighting
│   │   │   ├── ChatInput.tsx        # Textarea, send button, attach/stop controls
│   │   │   ├── StreamingIndicator.tsx
│   │   │   ├── ArtifactPanel.tsx    # Right-side Code/Preview panel for HTML & React outputs
│   │   │   ├── ArtifactFrame.tsx    # Sandboxed iframe: renders HTML directly, or Babel-transpiles React
│   │   │   └── ArtifactCodeView.tsx # Read-only syntax-highlighted source view (Code tab)
│   │   │
│   │   ├── models/
│   │   │   ├── ModelSelector.tsx    # Dropdown: cloud providers + local models grouped; local models download/spawn inline on click, no Settings detour
│   │   │   └── ProviderBadge.tsx    # Small icon/label per provider
│   │   │
│   │   ├── settings/
│   │   │   ├── SettingsPanel.tsx    # Slide-over/panel for credentials
│   │   │   ├── ProviderKeyForm.tsx  # One reusable form per provider (OpenAI/Anthropic/DeepSeek/Google)
│   │   │   ├── OllamaSettings.tsx   # Optional: custom Ollama endpoint, local-engine model directory, GPU layers, idle timeout — never required before first local chat
│   │   │   └── ThemeToggle.tsx      # Three-way Light / Dark / System segmented control
│   │   │
│   │   └── ui/                      # Small primitives: Button, Input, Dialog, Tooltip
│   │
│   ├── hooks/
│   │   ├── useChatSession.ts        # Wraps @ai-sdk/react useChat + persistence
│   │   ├── useProviderKeys.ts       # Reads/writes secrets via Tauri commands
│   │   ├── useModelRegistry.ts      # Static + dynamic (Ollama) model list
│   │   ├── useOllamaStatus.ts       # Polls local Ollama availability
│   │   ├── useTheme.ts              # Resolves + applies light/dark/system, syncs with OS live
│   │   └── useLocalModels.ts        # Merges downloaded + downloadable GGUF catalog; drives inline download/spawn from ModelSelector
│   │
│   ├── context/
│   │   └── AppSettingsContext.tsx   # Theme preference (light/dark/system), active provider defaults (non-secret)
│   │
│   ├── store/
│   │   ├── chatStore.ts             # zustand: chats, messages, active chat id
│   │   └── uiStore.ts               # zustand: sidebar collapsed, settings open
│   │
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── providerRegistry.ts  # Maps provider id -> AI SDK factory function
│   │   │   ├── modelCatalog.ts      # Static list of model ids per cloud provider
│   │   │   └── router.ts            # resolveModel(providerId, modelId, keys) -> LanguageModel
│   │   ├── tauri/
│   │   │   ├── keychain.ts          # invoke() wrappers for Rust keychain commands
│   │   │   └── store.ts             # wrapper around @tauri-apps/plugin-store
│   │   ├── persistence/
│   │   │   └── chatRepository.ts    # Connects via Database.load(), wraps execute()/select() — createChat/appendMessage/listChats/loadChat/deleteChat/searchChats
│   │   └── artifacts/
│   │       ├── detectArtifact.ts       # Parses a message's code fences -> { kind: 'html'|'react'|null, code }
│   │       └── buildPreviewDocument.ts # Builds the iframe srcDoc for HTML or Babel-transpiled React
│   │
│   ├── styles/
│   │   └── globals.css              # Tailwind entry + CSS variables for theme
│   │
│   └── types/
│       ├── chat.ts                  # Chat, Message types
│       ├── provider.ts              # ProviderId, ModelDescriptor types
│       └── artifact.ts              # ArtifactKind, Artifact types
│
├── public/
│   └── vendor/                      # Vendored UMD assets so previews work fully offline
│       ├── react.production.min.js
│       ├── react-dom.production.min.js
│       └── babel.min.js             # @babel/standalone, for in-browser JSX/TSX transpilation
│
├── package.json
├── tailwind.config.ts
├── vite.config.ts
└── tsconfig.json
```

**Why this separation matters for an AI-coder workflow:** each folder maps to one prompt-sized unit of work (`lib/ai/*` = "build the router," `components/settings/*` = "build the credentials UI"). Feed them to Cursor/Claude Code one directory at a time — never the whole tree at once.

---

## 2. PHASE 1: VISUAL FOUNDATION & CLEAN UI SHELL

### 2.1 Layout Skeleton (3-column, collapsible)

```
┌─────────┬───────────────────────────────┬──────────┐
│ Sidebar │           TopBar               │ (hidden  │
│ (240px, │  [Model ▾]      [⚙ Settings]  │  unless  │
│ collaps-├───────────────────────────────┤  opened) │
│ ible to │                                 │          │
│  56px)  │        Chat Message List        │ Settings │
│         │        (scrollable, centered    │  Panel   │
│ + New   │         max-w-3xl column)        │ (slide-  │
│  Chat   │                                 │  over,   │
│         ├───────────────────────────────┤  380px)  │
│ History │   Chat Input (sticky bottom)   │          │
│  list   │   [textarea]        [Send ▶]  │          │
└─────────┴───────────────────────────────┴──────────┘
```

- **Sidebar**: collapses to icon-only rail (56px) via a single toggle button pinned top-left — mirrors Msty/ChatGPT convention users already know. Persist collapsed state in `uiStore` + `plugin-store`.
- **Settings panel**: NOT a modal — a slide-over panel from the right, so users can glance at active chat while editing keys. Only one of {settings, nothing} occupies the right column at a time; it's not a permanent third column, to avoid clutter (this is the #1 complaint in competitive-app reviews: too many permanent panels fighting for space).
- **Chat column**: capped at `max-w-3xl`, centered — matches the "focused column" pattern that every clutter-free AI client (Msty, ChatGPT desktop, Raycast AI) converges on. Avoid full-bleed message widths; long line-lengths hurt readability.

### 2.2 Msty-style Details to Replicate

- **Model selector lives in the TopBar, not the sidebar** — it's the single most-used control after the input box, so it needs top-level real estate, styled as a minimal dropdown button (provider icon + model name + chevron).
- **Local models are never gated behind Settings** (verified against current Msty reviews, July 2026): Msty's own onboarding is specifically praised as "install, click a model, and be chatting in under five minutes" — the model picker *is* the install/launch point for local models ("click a model in the picker, MSTY downloads the GGUF, runs it via the bundled inference engine"), not a separate configuration screen a user has to find first. MindDock's `ModelSelector` follows the same rule: any local model — already-downloaded, or offered from a small curated catalog — is selectable directly from the TopBar dropdown. Selecting one triggers download-if-needed and engine startup inline, with progress shown in the dropdown itself, and the chat is usable the moment it's ready. Settings is where *optional* local-engine tuning lives (model directory, GPU layers, idle-unload timeout) — it's never a required stop before first use. See section 3.4.
- **No visible sliders/parameters by default.** Temperature, max tokens, etc. go behind an "Advanced" disclosure inside Settings — never inline in the chat UI. Surfacing tunable parameters by default is the top UX-clutter complaint against competitors like LM Studio's chat view.
- **Reasoning/thinking output is collapsed by default**, shown as a subtle "Thought for Xs ▾" pill above the final answer (this is exactly how the AI SDK's `reasoning` message part should be rendered — see `ReasoningBlock.tsx`). Never show raw `<think>` tags to the user.
- **Empty state**: centered logo/wordmark + 3-4 suggested prompt chips, no dashboard/widgets. Keep it a blank page, not a "home screen."

### 2.3 Theme System — Light, Dark, and System (fluid switching, no launch flash)

**Why this matters, per actual Msty reviews (research, July 2026):** across independent write-ups, "dark mode" and general theming consistently show up as a named quality-of-life feature, not an afterthought — reviewers specifically call out Msty's interface as clean, calming, and polished in a way rival tools (Jan, LM Studio, Open WebUI) aren't. None of the coverage suggests Msty treats light mode as a lesser citizen — a real desktop AI client is expected to support **light, dark, and "follow system"** as three equal, first-class options, not dark-with-a-light-mode-bolted-on. That's the bar this section targets.

**The three modes:**
- **Light** and **Dark** — explicit user choice, persisted, always wins regardless of OS setting.
- **System** — resolves to whichever the OS reports right now, and *keeps listening* — if the user's OS flips from light to dark on a schedule (common on macOS/Windows) while MindDock is open, the app should follow live, not just on next launch.

**Implementation pattern:**

```css
/* src/styles/globals.css */
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));

:root[data-theme="light"] {
  --bg-primary: #f7f8fa;
  --bg-secondary: #ffffff;
  --bg-elevated: #ffffff;
  --border-subtle: #e4e6ea;
  --text-primary: #16191d;
  --text-secondary: #6b7078;
  --accent: #3f6fe0;
  --radius-md: 10px;
}

:root[data-theme="dark"] {
  --bg-primary: #0d0f12;
  --bg-secondary: #16191d;
  --bg-elevated: #1e2126;
  --border-subtle: #2a2e35;
  --text-primary: #eceef0;
  --text-secondary: #9aa0a8;
  --accent: #5b8cff;
  --radius-md: 10px;
}

/* the "fluid" part: theme changes cross-fade instead of hard-cutting */
* {
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, fill 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  * { transition: none !important; }
}
```

```ts
// src/hooks/useTheme.ts
import { getCurrentWindow } from '@tauri-apps/api/window';
import { tauriStore } from '../lib/tauri/store';

export type ThemePref = 'light' | 'dark' | 'system';

// Resolves the *effective* theme from a preference, applies it to <html data-theme="...">,
// and — only in 'system' mode — subscribes to the OS-level theme-change event so MindDock
// follows a scheduled light/dark switch live, without a restart.
export function useTheme() {
  // 1. Load persisted preference (defaults to 'system' on first launch)
  // 2. If pref === 'system', read getCurrentWindow().theme() once, then
  //    getCurrentWindow().onThemeChanged(({ payload }) => applyTheme(payload))
  // 3. If pref === 'light' | 'dark', apply directly and ignore OS events
  // 4. applyTheme() sets document.documentElement.dataset.theme and persists the
  //    *preference* (not the resolved value) via tauriStore
}
```

**Avoiding the flash-of-wrong-theme on launch:** the most common thing that makes a Tauri app *feel* unpolished is a white flash before the real theme applies. Set `"visible": false` on the main window in `tauri.conf.json`, resolve the theme (from the persisted preference, or `getCurrentWindow().theme()` if `system`) *before* the first paint, apply `data-theme` to the root element, then call `getCurrentWindow().show()`. This keeps the window invisible for the ~10-20ms it takes to resolve theme rather than showing a wrong-colored frame and repainting.

**`ThemeToggle.tsx`** (in `components/settings/`) is a three-way segmented control — Light / Dark / System — not a binary switch, so "system" is a visible, selectable state rather than an implicit default that disappears once touched. Selecting a theme is instant and animated via the CSS transition above; there's no page reload or app restart.

Keep the palette to **one accent color** total in both modes. Msty-style apps read as "clean" largely because they resist adding secondary/tertiary accent colors — status colors (error red, success green) are the only exceptions, reserved for connection-test feedback in Settings.

### 2.4 Live Artifact Preview — HTML & Single-File React (offline-capable)

Since MindDock is a local desktop app (not a hosted web app), it does not have a bundler/dev-server running at chat-time to compile React code the way claude.ai's artifacts do server-side. The right pattern here is **in-browser transpilation** — the same trick CodeSandbox/JSFiddle use for zero-install live previews — running entirely inside a sandboxed `<iframe>` in the webview.

**How it works:**
1. `detectArtifact.ts` scans a finished assistant message for fenced code blocks. A block tagged ` ```html ` is treated as a direct HTML artifact; a block tagged ` ```jsx `/` ```tsx ` (or a single default-exported React component) is treated as a React artifact.
2. When an artifact is detected, `ArtifactPanel.tsx` occupies the **right column** — the same slot Settings uses (see 2.1). Only one of `{ settings, artifact, none }` is shown at a time; opening one closes the other, keeping the "no permanent third column" rule intact.
3. `ArtifactPanel.tsx` has two tabs: **Preview** (default) and **Code** (`ArtifactCodeView.tsx`, read-only, syntax-highlighted).
4. `buildPreviewDocument.ts` constructs the iframe's `srcDoc`:
   - **HTML artifact** → the user's HTML is injected directly, no transpilation needed.
   - **React artifact** → the srcDoc loads the three vendored scripts from `public/vendor/` (`react.production.min.js`, `react-dom.production.min.js`, `babel.min.js`), then embeds the artifact's source inside a `<script type="text/babel" data-presets="react,typescript">` tag followed by a small mount snippet (`ReactDOM.createRoot(document.getElementById('root')).render(<App />)`). Babel Standalone transpiles this in-browser at load time — no Vite/webpack step, no network call.
5. The iframe is sandboxed with `sandbox="allow-scripts"` only — no `allow-same-origin`, no `allow-top-navigation` — so an artifact can render and run its own JS but cannot read from or navigate the parent app.
6. **Vendoring the UMD builds locally (not loading them from a CDN)** is a deliberate choice: since MindDock already supports fully offline use via Ollama or the embedded local engine, artifact previews should not silently break for a user working offline. It also avoids the CSP/network complexity of allowing a Tauri webview to fetch arbitrary CDN scripts.

**Signature detail:** the Preview/Code toggle uses the same minimal pill-tab styling as the `ReasoningBlock.tsx` "Thought for Xs" pill from 2.2 — one consistent "collapsed-by-default, disclose-on-demand" interaction pattern reused across reasoning output and artifact output, rather than inventing a second UI language for the same idea.

---

## 3. PHASE 2: UNIVERSAL ROUTING WITH VERCEL AI SDK

### 3.1 Provider Registry Pattern

```ts
// src/lib/ai/providerRegistry.ts
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createDeepSeek } from '@ai-sdk/deepseek';
import { createGoogleGenerativeAI } from '@ai-sdk/google';

export type ProviderId = 'openai' | 'anthropic' | 'deepseek' | 'google' | 'ollama';

export interface ResolvedKeys {
  openai?: string;
  anthropic?: string;
  deepseek?: string;
  google?: string;
  ollamaBaseUrl?: string; // e.g. http://localhost:11434/v1 — Ollama's OpenAI-compatible endpoint
}

export function buildLanguageModel(
  providerId: ProviderId,
  modelId: string,
  keys: ResolvedKeys
) {
  switch (providerId) {
    case 'openai':
      return createOpenAI({ apiKey: keys.openai })(modelId);
    case 'anthropic':
      return createAnthropic({ apiKey: keys.anthropic })(modelId);
    case 'deepseek':
      return createDeepSeek({ apiKey: keys.deepseek })(modelId);
    case 'google':
      return createGoogleGenerativeAI({ apiKey: keys.google })(modelId);
    case 'ollama':
      // Ollama needs no real credential — it's local. Reuse the OpenAI provider
      // pointed at Ollama's OpenAI-compatible endpoint instead of a separate
      // Ollama-specific package. The apiKey value is required by the SDK's
      // types but is ignored by Ollama itself.
      return createOpenAI({
        baseURL: keys.ollamaBaseUrl ?? 'http://localhost:11434/v1',
        apiKey: 'ollama',
      })(modelId);
    default:
      throw new Error(`Unknown provider: ${providerId}`);
  }
}
```

### 3.2 Runtime Flow (a single prompt → dynamic endpoint)

```
User types prompt in ChatInput
        │
        ▼
useChatSession reads { providerId, modelId } from uiStore (active selection)
        │
        ▼
useProviderKeys.getKey(providerId)  ── invokes Tauri command ──▶ keyring::get_password()
        │  (returns decrypted key, or null for local Ollama which needs no key)
        ▼
buildLanguageModel(providerId, modelId, keys)  →  a LanguageModelV3 instance
        │
        ▼
streamText({
  model: resolvedModel,
  messages: chatHistory,
  reasoning: modelSupportsReasoning ? 'medium' : undefined,  // AI SDK 7 top-level option
})
        │
        ▼
   ┌──────────────┴───────────────┐
   │  providerId === 'ollama'?    │
   └──────────────┬───────────────┘
        YES ─────────────────────────────▶ request goes to http://localhost:11434/v1 directly
                                            (Ollama's OpenAI-compatible endpoint, hit via the
                                            same @ai-sdk/openai client used for cloud OpenAI)
                                            from the Tauri webview (no network egress,
                                            fully offline-capable)
        NO ──────────────────────────────▶ request goes straight to the cloud provider's
                                            HTTPS API using the AI SDK provider client
                                            (no custom backend server needed — Tauri apps
                                            can call provider APIs directly from the
                                            frontend process since there's no browser CORS
                                            sandbox in the way the way there would be on
                                            a public web app)
        │
        ▼
textStream chunks arrive → useChat/useChatSession appends deltas → ChatWindow re-renders
        │
        ▼
onFinish(): persist final message to chatRepository (SQLite via @tauri-apps/plugin-sql)
```

**Key architectural decision:** because this is a desktop app (not a public website), you do **not** need a Next.js-style `/api/chat` backend route just to hide API keys from a browser's network tab — the Tauri process boundary already keeps the keychain-stored key out of any webpage's JS-inspectable state beyond the moment `streamText` uses it. `streamText` and the provider clients can be called directly from your React frontend code running inside the Tauri webview. This removes an entire server layer that most Vercel AI SDK tutorials assume you need.

### 3.3 Tool-loop / reasoning notes for AI SDK 7

- AI SDK 7 defaults to a **single generation step**. If you later add tools, set `stopWhen` explicitly or the model will stop right after a tool call with empty text.
- Use the top-level `reasoning: 'low' | 'medium' | 'high'` option uniformly — it auto-maps to each provider's native reasoning parameter (DeepSeek's `reasoningEffort`, Gemini's thinking-budget config, and — since Ollama is now routed through the OpenAI provider — Ollama's own `reasoning_effort` field on its OpenAI-compatible endpoint), so `ReasoningBlock.tsx` doesn't need provider-specific branching.

### 3.4 Embedded Local Engine — GGUF Models via llama.cpp Sidecar (auto-surfaced, zero-config)

This is MindDock's answer to "I don't want to install and manage Ollama separately." A user can run a fully local model with no external daemon, by bundling llama.cpp's own server binary (`llama-server`) as a **Tauri sidecar process**.

**Architecture — reuses the Ollama routing pattern, doesn't duplicate it:**
- `llama-server` exposes the same OpenAI-compatible `/v1/chat/completions` surface Ollama does. So in `providerRegistry.ts`, a `'local'` provider case is just another `createOpenAI({ baseURL: 'http://127.0.0.1:<local-engine-port>/v1', apiKey: 'local' })` — no new AI SDK integration code, no custom `LanguageModelV3` implementation.
- A Rust command module (`commands/local_engine.rs`) owns the sidecar's lifecycle: `start_local_model(modelPath)`, `stop_local_model()`, and a background `tokio::time::interval` watchdog that checks last-request time and kills the process after **10 minutes idle** — freeing RAM/VRAM automatically. `RunEvent::Exit` in `main.rs` force-kills the sidecar so nothing lingers after MindDock itself closes.
- Requires the `tauri-plugin-shell` crate (Rust) to manage the sidecar process, registered alongside the existing plugins.

**The auto-surfaced UX rule (per the Msty research in 2.2) — this is the part that matters most:**
- On launch, MindDock scans a local models directory (`$APPDATA/minddock/models/`) for GGUF files already present, **and** shows a small curated catalog of recommended downloadable models (a handful of well-known, well-quantized general-purpose models — think one 3B, one 7-8B, one reasoning-capable option) — both surfaces populate directly into `ModelSelector`'s dropdown next to the cloud providers, under a "Local" group.
- **Selecting a not-yet-downloaded model in the dropdown starts the download immediately, inline** — a progress row replaces the model name in the dropdown itself ("Llama 3.2 3B — downloading 42%"), no modal, no redirect to Settings. Once downloaded, the sidecar auto-starts and the model becomes usable — same click, no second step.
- **Selecting an already-downloaded-but-idle model** re-spawns the sidecar (a few seconds) with an inline "Starting…" state on the send button, then streams normally.
- Settings' local-engine section is strictly for what a user would *optionally* tune later — custom model directory, GPU layer count (`--n-gpu-layers`), the idle-unload timeout — never a prerequisite screen someone has to visit before their first local chat.

**Known trade-offs to carry into the roadmap step (be upfront with the AI coder about these, don't let them get discovered mid-build):**
- Per-OS/per-GPU-backend binaries (CPU, CUDA, Metal, Vulkan) need to be bundled or fetched just-in-time from llama.cpp's GitHub releases on first local-model use — this is real packaging work, not a one-line dependency add.
- This sits *alongside* the existing Ollama integration (3.1–3.2), not instead of it — a user with Ollama already running should still see those models too, merged into the same "Local" group in the picker.

---

## 4. PHASE 3: SECURE CLIENT STORAGE

### 4.1 What goes where

| Data | Storage mechanism | Why |
|---|---|---|
| API keys (OpenAI/Anthropic/DeepSeek/Google) | **OS keychain via Rust `keyring` crate**, exposed as Tauri commands | Never touches disk in plaintext; uses macOS Keychain / Windows Credential Manager / Linux Secret Service natively |
| Ollama base URL | `tauri-plugin-store` (plain JSON) | Not a secret — just a local endpoint (defaults to `http://localhost:11434/v1`, Ollama's OpenAI-compatible path) |
| Downloaded GGUF model files | Local filesystem via `plugin-fs`, under `$APPDATA/minddock/models/` | Multi-GB binary files — plain files on disk, not a keychain/store concern |
| Local engine settings (model directory, GPU layers, idle-unload timeout) | `tauri-plugin-store` | Optional/advanced — never required before first local chat, see 3.4 |
| Theme, sidebar state, last active model | `tauri-plugin-store` | Non-sensitive UI prefs |
| Chat history | **SQLite via `@tauri-apps/plugin-sql`**, single `minddock.db` file under the app's data directory | Chat content isn't a "secret" in the credential sense, but stays fully local — never leaves the device except to the provider being queried. SQLite over flat JSON files because history needs to be searchable, sortable, and filterable (sidebar search, "recent chats") without loading and re-parsing every chat file on every launch — a real cost once a user has hundreds of chats. |

### 4.2 Chat History Schema (SQLite)

Two tables, defined as a **Rust-registered migration** (this is how `tauri-plugin-sql` actually works — migrations are declared in `main.rs` via a `Migration` struct passed to the plugin builder, not just triggered by a client-side call):

```sql
-- src-tauri/migrations/0001_init.sql (pulled into Rust via include_str!)
CREATE TABLE IF NOT EXISTS chats (
  id            TEXT PRIMARY KEY,      -- nanoid
  title         TEXT NOT NULL,
  provider_id   TEXT NOT NULL,
  model_id      TEXT NOT NULL,
  created_at    INTEGER NOT NULL,      -- unix ms
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id            TEXT PRIMARY KEY,      -- nanoid
  chat_id       TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role          TEXT NOT NULL,         -- 'user' | 'assistant'
  content       TEXT NOT NULL,         -- rendered text (markdown source)
  reasoning     TEXT,                  -- nullable — populated only for reasoning-capable responses
  created_at    INTEGER NOT NULL,
  sequence      INTEGER NOT NULL       -- explicit ordering within a chat, don't rely on created_at ties
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id, sequence);
CREATE INDEX IF NOT EXISTS idx_chats_updated_at ON chats(updated_at DESC);
```

```rust
// src-tauri/src/main.rs — migrations are registered here, not purely client-side
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

let migrations = vec![Migration {
    version: 1,
    description: "init_chats_and_messages",
    sql: include_str!("../migrations/0001_init.sql"),
    kind: MigrationKind::Up,
}];

// then in the Builder chain:
.plugin(SqlBuilder::default().add_migrations("sqlite:minddock.db", migrations).build())
```

On the frontend, `Database.load('sqlite:minddock.db')` connects to the already-migrated database — the JS side never defines schema, it only calls `db.execute(...)` / `db.select(...)`. `chatRepository.ts` wraps this with plain functions — `createChat()`, `appendMessage()`, `listChats()`, `loadChat(chatId)`, `deleteChat(chatId)`, `searchChats(query)` (a simple `LIKE` search on `title`/`content` is enough for v1 — full-text search via SQLite's `FTS5` extension is a reasonable later upgrade if search quality becomes a complaint, not a v1 requirement). `ON DELETE CASCADE` means deleting a chat via `chats` automatically removes its `messages` rows — no separate cleanup call needed in the repository.

### 4.3 Rust command implementation

```rust
// src-tauri/src/commands/keychain.rs
use keyring::Entry;
use tauri::command;

const SERVICE: &str = "minddock";

#[command]
pub fn save_api_key(provider: String, key: String) -> Result<(), String> {
    let entry = Entry::new(SERVICE, &provider).map_err(|e| e.to_string())?;
    entry.set_password(&key).map_err(|e| e.to_string())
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

Register in `main.rs`:
```rust
tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![
        commands::keychain::save_api_key,
        commands::keychain::get_api_key,
        commands::keychain::delete_api_key,
    ])
    .plugin(tauri_plugin_store::Builder::default().build())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_os::init())
    .plugin(sql_plugin()) // see section 4.2 — registers the chats/messages migration
    .run(tauri::generate_context!())
    .expect("error while running tauri application");

// sql_plugin() wraps the Migration/Builder setup shown in section 4.2, kept as its
// own function so main.rs's builder chain doesn't get cluttered with the migration vec inline.
```

### 4.4 Frontend wrapper

```ts
// src/lib/tauri/keychain.ts
import { invoke } from '@tauri-apps/api/core';

export const keychain = {
  save: (provider: string, key: string) => invoke<void>('save_api_key', { provider, key }),
  get: (provider: string) => invoke<string | null>('get_api_key', { provider }),
  delete: (provider: string) => invoke<void>('delete_api_key', { provider }),
};
```

### 4.5 Capabilities (Tauri v2 permission scoping)

In `src-tauri/capabilities/default.json`, explicitly allow only the commands/plugins actually used — Tauri v2 denies everything by default:
```json
{
  "identifier": "default",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "store:default",
    "fs:default",
    "dialog:default",
    "os:default",
    "sql:default",
    "sql:allow-load",
    "sql:allow-execute",
    "sql:allow-select"
  ]
}
```
Custom Rust commands (`save_api_key` etc.) are automatically callable once registered in `invoke_handler` — no extra capability entry needed for plain `#[command]` functions, but keep `fs`/`store`/`sql` scoped to app-data directories only, not full-disk access.

---

## 5. PHASE 4: AGENT-DRIVEN DEVELOPMENT ROADMAP

Copy-paste each step below as its own prompt into Cursor/Claude Code/Bolt. Do not combine steps — each is sized to avoid context exhaustion.

### Step 1 — Project Scaffolding
```
Create a new Tauri v2 + React 19 + TypeScript project using the official
create-tauri-app scaffold with the React-TS template. Set up Tailwind CSS v4
via the Vite plugin. Install these dependencies: ai, @ai-sdk/react,
@ai-sdk/openai, @ai-sdk/anthropic, @ai-sdk/deepseek, @ai-sdk/google,
zod, lucide-react, zustand, react-markdown,
remark-gfm, nanoid, @babel/standalone, @tauri-apps/plugin-store,
@tauri-apps/plugin-fs, @tauri-apps/plugin-dialog, @tauri-apps/plugin-os,
@tauri-apps/plugin-sql.
Add the `keyring` crate to src-tauri/Cargo.toml.
Set up the full folder structure exactly as specified in this document's
section 1.2. Do not implement any feature logic yet — just scaffold empty
files with basic exports/interfaces.
```

### Step 2 — Theme System & App Shell
```
Implement the light/dark CSS custom properties and the Tailwind v4
@custom-variant dark declaration from section 2.3 in src/styles/globals.css,
including the cross-fade transition and the prefers-reduced-motion override.
Implement useTheme.ts exactly per section 2.3: it must support 'light',
'dark', and 'system' preferences, persist the *preference* (not the
resolved value) via @tauri-apps/plugin-store, and in 'system' mode
subscribe to Tauri's getCurrentWindow().onThemeChanged so the app follows
an OS-level theme switch live. Set "visible": false on the main window in
tauri.conf.json and only call getCurrentWindow().show() after the initial
theme has been resolved and applied, to avoid a flash-of-wrong-theme on
launch. Build ThemeToggle.tsx as a three-way Light/Dark/System segmented
control. Then build AppShell.tsx, Sidebar.tsx, TopBar.tsx as a 3-column
responsive layout matching the ASCII wireframe in section 2.1. Sidebar
collapses to a 56px icon rail on toggle, state stored in uiStore
(zustand). No chat logic yet — use placeholder/mock content in each panel.
```

### Step 3 — Secure Keychain Commands (Rust)
```
Implement the three Tauri commands (save_api_key, get_api_key,
delete_api_key) exactly as specified in section 4.3, using the `keyring`
crate. Register them in main.rs's invoke_handler. Add the capabilities
JSON from section 4.5. Then implement the frontend wrapper in
src/lib/tauri/keychain.ts exactly as shown in section 4.4.
```

### Step 4 — Settings Panel UI
```
Build SettingsPanel.tsx as a right-side slide-over panel (not a modal).
Include ProviderKeyForm.tsx (reusable for OpenAI/Anthropic/DeepSeek/Google —
each just a labeled password-style input + Save/Test/Delete buttons) and
OllamaSettings.tsx as an OPTIONAL/advanced section: custom Ollama base URL,
local-engine model directory override, GPU layer count, and idle-unload
timeout. None of these fields are required before a user's first local
chat — that flow happens entirely from ModelSelector (see Step 7). Wire
Save/Delete to the keychain.ts functions from Step 3. Ollama URL, local
engine settings, and theme prefs should persist via @tauri-apps/plugin-store,
not the keychain.
```

### Step 5 — Provider Registry & Model Router
```
Implement src/lib/ai/providerRegistry.ts and providerRegistry's
buildLanguageModel function exactly as specified in section 3.1 — note that
the 'ollama' case reuses createOpenAI with a custom baseURL rather than a
separate Ollama package. Add src/lib/ai/modelCatalog.ts with a static list
of current model IDs for OpenAI, Anthropic, DeepSeek, and Google/Gemini
(ask me for the exact model ID strings if unsure — do not guess deprecated
ones). Add useModelRegistry.ts hook that merges the static catalog with a
dynamically-fetched list of locally installed Ollama models, fetched via a
GET to {ollamaBaseUrl}/models (Ollama's OpenAI-compatible model-list
endpoint, same base path as the completions calls).
```

### Step 6 — Model Selector UI
```
Build ModelSelector.tsx for the TopBar: a dropdown button showing the
active provider icon + model name, expanding into a grouped list — cloud
providers grouped by provider (using data from useModelRegistry), plus a
"Local" group. For now (before Step 7 exists), stub the Local group with
placeholder entries; it gets wired to real data in the next step. Selecting
an item updates uiStore's activeProvider/activeModel and persists the
choice via plugin-store.
```

### Step 7 — Embedded Local Engine (llama.cpp sidecar, auto-surfaced)
```
Implement the embedded local engine exactly per section 3.4. Add
tauri-plugin-shell to src-tauri/Cargo.toml. Implement
commands/local_engine.rs with start_local_model(modelPath), 
stop_local_model(), and a tokio interval watchdog that stops the sidecar
after 10 minutes of no requests; hook RunEvent::Exit in main.rs to force-kill
the sidecar on app close. The sidecar is llama-server, launched to expose
an OpenAI-compatible endpoint on 127.0.0.1 at a locally-chosen port. Add
the 'local' case to providerRegistry.ts's buildLanguageModel, reusing
createOpenAI with that sidecar's baseURL — do not write a custom
LanguageModelV3 implementation. Implement useLocalModels.ts: on launch,
scan $APPDATA/minddock/models/ for already-downloaded GGUF files, and
combine that with a small hardcoded catalog of recommended downloadable
models (ask me for the exact model names/URLs to include — do not invent
download URLs). Wire this into ModelSelector.tsx's "Local" group from
Step 6: selecting an undownloaded model starts the download inline with a
progress row replacing the model name in the dropdown itself (no modal, no
navigation to Settings); once downloaded the sidecar auto-starts and the
model is immediately usable. Selecting an idle-but-downloaded model
re-spawns the sidecar with an inline "Starting…" state on the send button.
```

### Step 8 — Chat Core (streaming)
```
Implement useChatSession.ts wrapping @ai-sdk/react's useChat, feeding it
a custom fetch/transport that calls streamText using
buildLanguageModel(activeProvider, activeModel, resolvedKeys) directly
in-process (per the runtime flow in section 3.2 — no backend route).
Build ChatWindow.tsx, MessageBubble.tsx, ChatInput.tsx,
StreamingIndicator.tsx. Support stop/regenerate. Use the AI SDK 7
top-level `reasoning` option when the active model supports it.
```

### Step 9 — Reasoning Display & Markdown Rendering
```
Build ReasoningBlock.tsx: renders the AI SDK's reasoning message parts as
a collapsed "Thought for Xs ▾" pill above the final answer, per section
2.2. Build MarkdownRenderer.tsx using react-markdown + remark-gfm with
syntax-highlighted code blocks. Wire both into MessageBubble.tsx.
```

### Step 10 — Live Artifact Preview (HTML & React)
```
Copy the UMD builds react.production.min.js and react-dom.production.min.js
(from the installed react/react-dom packages' umd/ folders) and babel.min.js
(from the installed @babel/standalone package) into public/vendor/ — do not
fetch these from a CDN at runtime, they must work fully offline. Implement
detectArtifact.ts to scan a finished assistant message for ```html or
```jsx/```tsx fenced code blocks. Implement buildPreviewDocument.ts exactly
per section 2.4: HTML blocks render directly in the iframe srcDoc; React
blocks render via a <script type="text/babel"> tag using the vendored Babel
Standalone, mounted with ReactDOM.createRoot. The iframe must use
sandbox="allow-scripts" only (no allow-same-origin). Build
ArtifactPanel.tsx (Preview/Code tabs, right-column slot shared with
SettingsPanel — only one of settings/artifact/none is open at a time),
ArtifactFrame.tsx (the iframe wrapper), and ArtifactCodeView.tsx
(read-only syntax-highlighted source).
```

### Step 11 — Chat Persistence & History Sidebar
```
Implement src-tauri/migrations/0001_init.sql exactly per section 4.2 (chats
+ messages tables, indexes, ON DELETE CASCADE), and register it in main.rs
via a tauri_plugin_sql Migration struct + add_migrations("sqlite:minddock.db", ...)
— do not try to run schema-creation SQL from the frontend, migrations are
Rust-registered. Add features = ["sqlite"] to tauri-plugin-sql in Cargo.toml.
Implement chatRepository.ts using Database.load('sqlite:minddock.db') to
connect (the schema is already applied by the time this resolves), then
expose createChat(), appendMessage(), listChats(), loadChat(chatId),
deleteChat(chatId), and searchChats(query) (a LIKE-based search on
title/content is sufficient for v1). Wire chatStore.ts (zustand) to call
listChats() on launch and populate the Sidebar's chat list with titles,
timestamps, and a delete action wired to deleteChat().
```

### Step 12 — Empty States, Polish, Error Handling
```
Add the empty-state screen (centered wordmark + 4 suggested prompt
chips) shown when no chat is active. Add error toasts for: missing API
key for selected provider, Ollama unreachable, network failure mid-stream
(with a Retry button using useChat's reload()). Do a final pass removing
any placeholder/mock content from earlier steps.
```

### Step 13 — Build & Package
```
Configure tauri.conf.json with bundle identifier com.minddock.app,
MindDock icons (built from the icon set already generated), and app
metadata. Run `npm run tauri build` and verify signed/unsigned builds
succeed for the current OS. Document any platform-specific keychain
permission prompts a user will see on first save (macOS Keychain access
dialog, Linux Secret Service requirement).
```

---

## Summary Checklist Before You Start Feeding Steps to Your AI Coder

- [ ] Node.js 20+, Rust stable toolchain, and `cargo` installed
- [ ] Ollama installed locally (optional — only needed to test Ollama routing specifically; the embedded local engine in Step 7 works without it)
- [ ] API keys ready for at least one of OpenAI/Anthropic/DeepSeek/Google to test Step 8 end-to-end
- [ ] Feed Steps 1→13 **one at a time**, reviewing the diff after each before moving on
- [ ] After Step 3, actually test save/get/delete on your own OS before building UI on top of it — keychain behavior is the one piece of this stack most likely to need OS-specific debugging
- [ ] After Step 7, confirm a local GGUF model can be selected, downloaded, and chatted with entirely from ModelSelector — no detour through Settings — then leave it idle 10+ minutes and confirm the sidecar actually stops (check the process list, not just the UI)
- [ ] After Step 10, disconnect from the internet and confirm an HTML and a React artifact both still preview correctly — this is the actual test that the vendored-offline approach worked
