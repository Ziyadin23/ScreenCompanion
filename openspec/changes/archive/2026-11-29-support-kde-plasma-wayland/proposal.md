## Why

SC’s shared desktop interface runs on Fedora, but the beta.22 RPM requires Hyprland’s portal and the application forces GNOME’s secure store. A Plasma user also receives shortcut instructions for another desktop.

## What Changes

- Support Fedora 44 x86-64 with KDE Plasma 6 on Wayland. Use KWin, the KDE sharing portal and an unlocked secure store appropriate to the existing profile.
- Expose the seven SC actions through Plasma’s shortcut settings. Keep the common Answer, Question, Setup and Settings interface and preserve existing Hyprland and Windows workflows.
- Qualify the installed package in an isolated Plasma session and document the measured behavior and keyboard setup.

## Capabilities

### New Capabilities

- `plasma-desktop` covers secure startup and upgrades on Plasma, user-approved capture, desktop actions and the shared panel workflow.

### Modified Capabilities

None.

## Impact

The change affects the Electron Linux startup, secure store selection, panel geometry, shortcut guidance and Fedora RPM. Verification covers isolated KDE services and synthetic content. Windows and Hyprland retain their platform-specific integration and release channels.
