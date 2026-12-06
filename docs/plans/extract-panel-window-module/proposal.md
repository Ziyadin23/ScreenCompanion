# Proposal: move panel window geometry into one module

Owner: [issue #230](https://github.com/Ziyadin23/ScreenCompanion/issues/230).

## Why

[`desktop/src/main/index.ts`](../../../desktop/src/main/index.ts) is the most changed source file: 40 changes in the 3 months before 2026-12-06. About 30 module-level variables in it control how the panel window is sized, placed, shown and hidden on Windows, KDE Plasma and Hyprland. `publish()` is 120 lines long. It mixes the tray, capture protection, the Linux dialog window and panel geometry.

There is no seam for panel geometry. The only way to test it is to start the whole main entry with a mocked Electron. [`panel-resize.test.ts`](../../../desktop/tests/main/panel-resize.test.ts) does this and is 1,208 lines long.

## What changes

- A new main-process module owns the panel geometry state and the rules for each desktop.
- The entry file calls the module through a small interface. `publish()` keeps only the tray, capture protection, state delivery and the Linux dialog window.
- New tests use the module interface directly, with a fake window and screen.
- [`ARCHITECTURE.md`](../../../ARCHITECTURE.md) describes the module.

## What does not change

- User-visible behavior on Windows, Plasma and Hyprland, the saved panel size format and the IPC contract.
- The existing `panel-resize.test.ts` and `controller.test.ts` assertions. They are the behavior oracle for this refactor.
- The Settings draft state and the startup sequence. The [architecture review](design.md#review-source) found them but they are separate work.
