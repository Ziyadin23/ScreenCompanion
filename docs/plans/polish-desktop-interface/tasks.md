# Polish the desktop interface

Issue: [#235](https://github.com/Ziyadin23/ScreenCompanion/issues/235) · Branch: `feat/235-polish-desktop-interface`

The user approved all 16 items on 2026-12-09. The scope is what people see and feel in Setup, Settings and the answer panel. Behavior rules in [UI behavior](../../../CODING_STANDARDS.md#ui-behavior) stay unchanged.

## 1. Setup and Settings (Astryx surfaces)

- [x] 1.1 Switch for "Show API key" in Setup and Models & API (item 1)
- [x] 1.2 Astryx Slider for transparency, text visibility and text size (items 2, 16 of the first list)
- [x] 1.3 SegmentedControl for request pipeline and DeepSeek reasoning (item 3)
- [x] 1.4 Collapsible for closed Settings sections (item 4)
- [x] 1.5 Settings page menu restyle (item 5)
- [x] 1.6 Kbd key caps on the Commands page (item 6)
- [x] 1.7 Toast for copy confirmations (item 7)
- [x] 1.8 No visible focus box on the page heading (item 8)
- [x] 1.9 Setup heading sizes (item 9)
- [x] 1.10 Shortcuts visible on the Answer & shortcuts page (item 10)
- [x] 1.11 Panel preview stays in view (item 11)
- [x] 1.12 Short transitions with reduced-motion fallback (item 14)

## 2. Answer panel

- [x] 2.1 Question help text fits at the default height (item 12)
- [x] 2.2 Separate icon for "Send with screenshot" (item 13)
- [x] 2.3 Clearer busy state (item 15)
- [x] 2.4 Copy answer button (item 16)
- [x] 2.5 Key caps in the empty panel (item 6)

## 3. Verification and handoff

- [x] 3.1 `npm run verify` passes; renderer tests cover changed behavior
- [x] 3.2 Preview screenshots before and after
- [x] 3.3 Update Windows UI selectors that changed (`tests/ui`, `tests/preview`, `tests/linux`)
- [ ] 3.4 Windows UI and Linux GUI checks (needs the Windows VM and an isolated compositor)
- [ ] 3.5 Local beta handoff
- [ ] 3.6 Independent review and PR

## Checkpoints

### 2026-12-09

- Worktree created from `origin/main` at `28fc12a`. Baseline renderer tests: 5 files, 163 passed.
- Next: task group 1.

### 2026-12-09 (end of session)

Changes are uncommitted in the worktree. The user has not asked for a commit, push or PR yet.

Decisions and deviations, recorded for the reviewer:
- 1.5: kept the accessible tab list (role `tab`, narrow horizontal mode) and restyled it with an accent bar and transitions. Astryx SideNav has no horizontal mode and would replace the tab semantics that the renderer, preview and Windows UI suites depend on.
- 1.6 and 2.5: local `KeyCaps` component with Astryx tokens. Astryx `Kbd` upper-cases key names ("PAGE UP") and replaces Enter with a symbol.
- 1.7: local `Toast` inside the themed dialog. Astryx Toast mounts permanent document-wide `alert` and `status` live regions, which duplicated SC's own alerts and broke about 20 tests.
- 1.8: the focus ring on the page heading stays (required by the Retry spec and WCAG 2.4.7) but now hugs the title text.
- 2.1: no change needed. At the real 128 px Windows input minimum the help line fits; the earlier clipping came from the preview's top bar.
- Found and fixed a keyboard trap: shortcut fields recorded Tab. Plain Tab and Shift+Tab now leave the field. Regression test added.
- Settings keeps a focused control in place when Retry's loading message leaves (the always-visible shortcuts made the page scroll).
- New `copyAnswer` IPC command copies `controller.copyableAnswer()` from the focused panel with clipboard readback.

Verification on Fedora 44 host, worktree base `28fc12a`:
- `npm run verify` (desktop): exit 0; 44 files, 1901 passed, 1 skipped; lint and build passed.
- `node --test tests/preview/shortcut-recovery.test.mjs` after build: 35 passed, 0 failed (main baseline: 35/0).
- `npx playwright test --config playwright.preview.config.ts`: 26 passed.
- `npx playwright test --config tests/preview/playwright.config.ts`: 2 passed. `setup-menu-fit` 3/0, `setup-menu-wheel` 3/0, `setup-service` 10/0.
- `npm run check:docs` and `git diff --check`: passed.
- Not run: `tests/ui` (Windows only; slider, segment and toolbar selectors were updated without a run) and `tests/linux/panel-settings.mjs` (needs an isolated Hyprland compositor).

Open: 3.4 Windows UI and Linux GUI runs, 3.5 local beta handoff, 3.6 independent review and PR. Owner: user decides when to commit and open the PR; Windows VM work follows the private workspace handoff.
