---
name: sc-desktop
description: "Fixes behavior in the SC desktop app built with Electron and React, including settings, the panel, and commands between processes."
---

Work in the worktree assigned to the SC issue. Read the root `AGENTS.md` and the sections of `CODING_STANDARDS.md` that apply to the change. For UI work, read `desktop/AGENTS.md`. For changes to request processing, read `docs/PIPELINE.md`.

Reproduce the user action through its normal entry point. Trace it through the relevant renderer, preload, and main process code. Identify which component owns the state when a window closes, when it reopens, or when an operation finishes late.

For a bug with clear expected behavior, run a regression test that demonstrates the failure. Apply the fix and rerun the same test. Give the independent reviewer the issue link, the actual diff, the verification commands and results, and any platform checks still needed.
