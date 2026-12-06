# SC architecture

SC is an Electron desktop application written in TypeScript and React. The application source has about 5,800 lines in [`desktop/src/`](desktop/src/) and 1,084 lines of Windows-only C++ in [`desktop/native/`](desktop/native/).

## System flow

```mermaid
flowchart LR
  Renderer["Renderer (React + Astryx)"] --> Preload["Preload (window.sc)"]
  Preload --> Main["Main (IPC + Controller)"]
  Main --> Pipeline["Pipeline"]
  Pipeline --> Providers["Providers"]
  Main --> Platform["Platform (Windows C++ / Linux Wayland)"]
  Main --> Storage["Storage (DPAPI / Secret Service)"]
  Providers --> Platform
  Storage --> Platform
```

The renderer sends commands through the typed `window.sc` bridge in `desktop/src/preload/index.ts`. Main-process `sc:*` IPC handlers validate the sender and payload, then pass commands to the controller. The controller coordinates capture, pipeline execution, encrypted settings, and window state, and publishes state updates back to the renderer through `window.sc.subscribe`.

## Codebase layers

| Source directory | Responsibility | Matching tests |
| --- | --- | --- |
| [`desktop/src/main/`](desktop/src/main/) | App startup, `sc:*` IPC handlers, request controller, window lifecycle, [panel window module](#panel-window-module), Linux portal capture, diagnostics, and updates | [`desktop/tests/main/`](desktop/tests/main/) |
| [`desktop/src/preload/`](desktop/src/preload/) | Typed `window.sc` and `window.scStartup` `contextBridge` API | [`desktop/tests/main/`](desktop/tests/main/), [`desktop/tests/renderer/`](desktop/tests/renderer/) |
| [`desktop/src/contracts/`](desktop/src/contracts/) | Shared TypeScript types, `provider-models.json`, defaults, model/pipeline selection, and Linux desktop/action contracts | [`desktop/tests/main/`](desktop/tests/main/), [`desktop/tests/pipeline/`](desktop/tests/pipeline/), [`desktop/tests/platform/`](desktop/tests/platform/), [`desktop/tests/renderer/`](desktop/tests/renderer/) |
| [`desktop/src/renderer/`](desktop/src/renderer/) | React Answer/Question panel, Astryx Setup and Settings views, shortcut recorder, and update UI | [`desktop/tests/renderer/`](desktop/tests/renderer/), [`desktop/tests/preview/`](desktop/tests/preview/), [`desktop/tests/ui/`](desktop/tests/ui/) |
| [`desktop/src/themes/`](desktop/src/themes/) | Custom Astryx compact theme (`sc-compact`) source and built CSS/JS artifacts | [`desktop/tests/renderer/`](desktop/tests/renderer/) |
| [`desktop/src/pipeline/`](desktop/src/pipeline/) | Prompts, JSON schemas, question extraction, visual cropping, canonical answer validation, and trusted retries | [`desktop/tests/pipeline/`](desktop/tests/pipeline/), [`desktop/tests/lab/`](desktop/tests/lab/) |
| [`desktop/src/providers/`](desktop/src/providers/) | Stateless HTTP adapters and response/usage parsers for OpenAI, Groq, Gemini, Mistral, OpenRouter, and DeepSeek | [`desktop/tests/providers/`](desktop/tests/providers/) |
| [`desktop/src/platform/`](desktop/src/platform/) | Platform adapters for Windows (`sc_windows.node`) and Linux (Wayland/Hyprland/Plasma actions, `curl` HTTP transport, shortcut validation) | [`desktop/tests/platform/`](desktop/tests/platform/), [`desktop/tests/linux/`](desktop/tests/linux/) |
| [`desktop/src/storage/`](desktop/src/storage/) | Encrypted SSK3 settings vault (Windows DPAPI, Linux Secret Service or KWallet), legacy migration, and panel-size persistence | [`desktop/tests/storage/`](desktop/tests/storage/), [`desktop/tests/windows/`](desktop/tests/windows/) |
| [`desktop/native/`](desktop/native/) | Windows-only C++ N-API addon (`sc_windows.node`): GDI/WIC capture and crops, DPAPI, WinHTTP, capture exclusion, global hotkeys, and hover-wheel hook | [`desktop/tests/windows/`](desktop/tests/windows/), [`desktop/tests/ui/`](desktop/tests/ui/) |

### Panel window module

[`desktop/src/main/panel-window.ts`](desktop/src/main/panel-window.ts) owns the size, place, visibility and remembered size of the answer panel. It holds the rules for Windows, KDE Plasma and Hyprland. All panel geometry state lives inside it.

The entry file creates the module once. It passes in the panel window, the screen, the native bridge, a Hyprland adapter and a few callbacks. The module does not import them, so a test can pass fakes.

The module has four members. `update(state, capturing)` applies each published state. `setComposerHeight(height)` records the composer height. `surface` and `hiding` show the panel state to the entry file. The Linux Setup and Settings dialog window, the tray, capture protection and IPC stay in `index.ts`.

[`panel-window.test.ts`](desktop/tests/main/panel-window.test.ts) tests the module through that interface with a fake window and screen. [`panel-resize.test.ts`](desktop/tests/main/panel-resize.test.ts) still starts the real entry file.

## Contributor recipes

Read [the rules for your task](CODING_STANDARDS.md#choose-the-rules-for-your-task) before you change behavior.

### 1. Add or update an AI model or provider

1. Add or update model IDs in [`desktop/src/contracts/provider-models.json`](desktop/src/contracts/provider-models.json). If a model has text-only or reasoning rules, update [`desktop/src/contracts/model-selection.ts`](desktop/src/contracts/model-selection.ts).
2. If you add a new provider, register its ID in `PROVIDERS` in [`desktop/src/contracts/index.ts`](desktop/src/contracts/index.ts) and add its empty key slot to `ProviderKeys` in [`desktop/src/contracts/defaults.ts`](desktop/src/contracts/defaults.ts).
3. Add or update the endpoint, request body, and response parser in [`desktop/src/providers/index.ts`](desktop/src/providers/index.ts).
4. Add mocked adapter and network tests in [`desktop/tests/providers/`](desktop/tests/providers/).
5. Run `npm test` from the repository root. Update [service and model selection](docs/USER_GUIDE.md#service-and-model-selection) when user-facing model behavior changes.

### 2. Change a UI panel or setting

1. Update shared state, command, or preference types in [`desktop/src/contracts/`](desktop/src/contracts/) if the change crosses IPC.
2. Edit React components and styles in [`desktop/src/renderer/`](desktop/src/renderer/) (`App.tsx`, `Settings.tsx`, `Setup.tsx`, `styles.css`). If you edit the Astryx theme under [`desktop/src/themes/`](desktop/src/themes/), run `npm --prefix desktop run theme:build`.
3. Preview your changes without an API key:
   - Run `npm run preview` to inspect Astryx Settings and Setup in your browser.
   - Run `npm run preview:ui` to inspect the synthetic Electron desktop panel.
4. Add or update unit tests in [`desktop/tests/renderer/`](desktop/tests/renderer/) (and browser checks in [`desktop/tests/preview/`](desktop/tests/preview/) when layout changes).
5. Run `npm run verify` from the repository root.

### 3. Improve Linux desktop integration

1. Update desktop detection in [`desktop/src/contracts/linux-desktop.ts`](desktop/src/contracts/linux-desktop.ts) and action labels, help text, or launch commands in [`desktop/src/contracts/linux-actions.ts`](desktop/src/contracts/linux-actions.ts).
2. Update compositor geometry, action dispatch, or `curl` transport in [`desktop/src/platform/`](desktop/src/platform/) (`linux.ts` and `linux-transport.ts`). Update panel size, placement and fitting rules in [`desktop/src/main/panel-window.ts`](desktop/src/main/panel-window.ts). Update Wayland portal capture in [`desktop/src/main/linux-capture.ts`](desktop/src/main/linux-capture.ts) if capture behavior changes.
3. Add or update portable tests in [`desktop/tests/platform/`](desktop/tests/platform/). Use [`desktop/tests/main/panel-window.test.ts`](desktop/tests/main/panel-window.test.ts) for panel geometry and [`desktop/tests/main/linux-capture.test.ts`](desktop/tests/main/linux-capture.test.ts) for capture changes.
4. Run `npm test` (or `npm run verify`) from the repository root. For isolated Fedora Wayland checks, see [`desktop/tests/linux/`](desktop/tests/linux/) and [tests/README.md](tests/README.md#hyprland-panel-geometry).

## Next steps

- [Contributing to SC](CONTRIBUTING.md) — 5-minute quick start and pull request workflow.
- [Development guide](docs/DEVELOPMENT.md) — full setup, CI checks, and document ownership.
- [Pipeline reference](docs/PIPELINE.md) — screenshot pipeline modes, crops, and prompt contracts.
- [Tests and fixtures](tests/README.md) — portable, Windows native, UI, and Linux test suites.
