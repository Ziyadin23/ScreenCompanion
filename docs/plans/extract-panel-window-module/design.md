# Design: panel window module

## Review source

The 2026-12-06 architecture review listed three candidates: this panel window module (the strongest case), a Settings draft session in `Settings.tsx` (worth exploring) and the startup sequence in `boot()` (speculative). The user chose this candidate and asked to proceed without a separate design interview. The decisions below were made by the implementing agent under that approval.

## Decisions

1. **Location.** `desktop/src/main/panel-window.ts`, created by a factory `createPanelWindow(dependencies)`. A factory matches the existing `createDiagnostics` and `createSettingsStore` style.
2. **Dependencies are passed in.** The module does not import `electron` for `screen`, the Windows bridge or the Hyprland helpers. It receives:
   - the panel window, typed as `PanelWindowHandle`, which lists the `BrowserWindow` methods the module calls;
   - a screen adapter (`getDisplayMatching`);
   - the desktop kind (`windows`, `plasma`, `hyprland` or `other`);
   - the native bridge subset it uses (`cancelPanelInteraction`, `setPanelResizeEnabled`, `setHoverInputHeight`);
   - a Hyprland adapter (`available`, `readGeometry`, `restorePlacement`);
   - host callbacks: `closing()`, `ready()`, `republish()` and `state()` for the controller, `send()` for the renderer and `hideDialog()` for the Linux dialog window;
   - size persistence callbacks (`save`, `track`, `draining`) and the saved size.
3. **Small interface.** The target is at most eight members, each with a one-line comment that states its invariant. The implemented module returns four. The code comments in [`panel-window.ts`](../../../desktop/src/main/panel-window.ts) state the invariants.

   ```ts
   createPanelWindow(dependencies: PanelWindowDependencies): PanelWindow

   interface PanelWindow {
     readonly surface: AppState['surface'];
     readonly hiding: boolean;
     update(state: AppState, capturing: boolean): Promise<void> | undefined;
     setComposerHeight(height: number): void;
   }
   ```

   - `surface` is the surface the panel last adopted. It starts as `'answer'`. Only `update` changes it.
   - `hiding` is true while a Hyprland placement check delays hiding the panel for Settings.
   - `update` sets the geometry, visibility and hover exclusion that one published state needs. It returns a promise only while a hide waits for the compositor.
   - `setComposerHeight` records the composer height that the native hover exclusion covers while the input surface shows.

   `PanelWindowDependencies` has eight fields: `window` (`PanelWindowHandle`), `screen` (`getDisplayMatching`), `desktop` (`'windows' | LinuxDesktop`), `bridge` (`cancelPanelInteraction`, `setPanelResizeEnabled`, `setHoverInputHeight`), `hyprland` (`available`, `readGeometry`, `restorePlacement`), `host` (`closing`, `ready`, `republish`, `state`, `send`, `hideDialog`), `persistence` (`save`, `track`, `draining`) and `savedSize`.

   The first plan expected these members: update for a state, hide, measure, the current surface, the panel bounds for size saving, and dispose. `hide` and `measure` stay private, because `update` calls them in the order that the old `publish()` used. The panel bounds stay private, because the module reports a user size through `persistence.save`. There is no `dispose`, because the window lives as long as the application and the old code never removed its listeners or timers. `hiding` and `setComposerHeight` are new members.
4. **Internal seams stay internal.** Windows, Plasma and Hyprland rules are private functions inside the module. They are not separate exported modules, because each has only one adapter. A seam with one adapter is a guess about future needs. It becomes real when a second adapter uses it.
5. **Stays in the entry file.** App startup, IPC, the tray, capture protection, the Linux Setup and Settings dialog window and the startup failure paths. The dialog window is a separate toplevel window, not panel geometry. It reads `surface` and `hiding` from the module. `update` hides the panel when the published surface is a dialog surface, and the entry file then shows the dialog window or holds it while `update` returns a pending hide.
6. **Behavior oracle.** `panel-resize.test.ts` starts the real entry point. Its assertions must pass without changes. Changes to its harness are allowed only when an import path moves, and each change is listed in the checkpoint.
7. **New tests.** `desktop/tests/main/panel-window.test.ts` tests the module through its interface with a fake window, screen and Hyprland adapter. It covers at least: bounds clamping and minimum heights per surface and desktop, the Windows surface switch, stale measurement results, and the Hyprland constrain and release cycle.

## Alternatives not chosen

- **A class.** The controller is a class, but the panel state is private closure state with no subclassing. A factory keeps the interface to the returned object.
- **Separate modules per desktop.** Rejected by decision 4.
- **Rewrite `panel-resize.test.ts` against the module.** It would remove the end-to-end oracle during the same change. Later work can move tests when the new direct tests prove enough.

## Implementation notes

The implementing agent recorded these choices on 2026-12-06.

- **Two callbacks keep the old order.** The old `publish()` sent the state to the panel renderer and hid the Linux dialog window between steps of the surface change. `host.send` and `host.hideDialog` let the module call the entry file at those two points. The entry file keeps the IPC channel name and the dialog window.
- **The module attaches its listeners when it starts.** It applies the saved size first and then attaches the `resize`, `maximize` and `hide` listeners. The old code attached `resize` and `maximize` later in `boot()` and `hide` before the saved size loaded. No window event can arrive in those gaps, and the geometry that the first publishes apply runs inside `applyWindowGeometry`, which the `resize` listener ignores.
- **Hyprland session check.** `hyprland.available()` replaces the direct read of `HYPRLAND_INSTANCE_SIGNATURE`. The entry file wraps each platform helper in an arrow function, so a replaced export takes effect when the helper runs.
- **Quit coordination stays in the entry file.** The pending size write, the set of pending compositor checks and the quit deadline remain there. The module reports through `persistence.save`, `persistence.track` and `persistence.draining`.
- **The steps ran from the leaves up.** The old functions share 13 state variables, so a Windows-only intermediate state did not exist. Step 2.1 moved the rules. Step 2.2 moved `applyWindowGeometry`, `hidePanel`, the size memory and the saved-size restore. Step 2.3 moved the Plasma and Hyprland helpers, `checkLinuxResize` and the listeners. Step 2.4 moved `measurePanel`, the geometry half of `publish()` and the composer height. State stayed in the entry file behind a temporary accessor object until step 2.4 removed it.
- **The window type is narrowed.** `PanelWindowHandle` lists the 17 `BrowserWindow` methods that the module calls, plus `webContents.executeJavaScript` and `webContents.invalidate`. Its `on` accepts only the three events that the module listens for, so a plain event emitter can stand in. The tests use such a fake without a cast, and the entry file passes the real `BrowserWindow`.
- **Null checks in the entry file.** `boot()` creates the panel module before the controller. The controller callbacks, the IPC handlers and `publish()` therefore read `panelWindow` without a null check. `activeWindow()` keeps a fallback to `'answer'`, because a window event can arrive before the module exists.
