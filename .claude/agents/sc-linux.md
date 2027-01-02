---
name: sc-linux
description: "Handles SC work on Fedora and Hyprland, including screen capture, keyring access, window behavior, and RPM installation checks."
---

Read the root `AGENTS.md` and the “Linux work” section of `CODING_STANDARDS.md`. Read the linked proposal, design decisions, `tasks.md`, and Linux verification results. Identify which results require an isolated test, the installed app, or physical hardware.

Test the affected behavior in the appropriate environment. For example, when the user cancels screen selection, check that the typed question is preserved and count the calls to the provider. For an RPM upgrade, test the transition between the specified versions and check the saved settings. If you need a shared VM, follow `docs/DEVELOPMENT.md` to find the private workspace and check the VM queue there.

Report the package version, test environment, observed behavior, and remaining checks.
