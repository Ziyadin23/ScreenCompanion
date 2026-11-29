## Context

The Windows and Linux builds already share the renderer, request controller and pipeline. The Linux platform currently selects a single password backend at startup, packages one compositor portal, and calls Hyprland-specific window helpers. Plasma supplies its own secure wallet, KWin, screen-sharing chooser and shortcut settings.

## Goals

Make the normal daily workflow work on Fedora Plasma Wayland. Preserve the user's encrypted profile across app updates and desktop changes. Keep the common appearance, controls, draft behavior and settings across Windows, Hyprland and Plasma.

## Decisions

- Identify the session once from standard desktop information and pass that value to the shared renderer. Keep compositor-specific geometry and settings help on the matching platform path.
- Use a secure wallet selected before Electron initializes. Existing vaults retain their original backend. A locked wallet or failed decryption keeps the existing file intact and shows recovery instructions.
- Ship one Fedora RPM that accepts the native desktop service providers. Expose SC actions as desktop actions in Plasma so users can assign their own keys in System Settings. Continue accepting the existing command-line actions.
- Use Electron’s Wayland portal capture with the normal KDE chooser and PipeWire. The desktop session owns consent and screen selection. Compare the packaged setup, panel and keyboard workflow with the Windows build using synthetic questions.

## Verification boundaries

Use disposable profiles, wallet data, clips and synthetic screens. Test selecting and cancelling a real KDE chooser, automatic menu and shortcut discovery, remapping and saving the panel size, and an answer workflow. Record the exact portal, wallet, compositor, package and test results. The hardware test already tracked by #14 retains its own evidence.
