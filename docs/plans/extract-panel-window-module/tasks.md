# Tasks

Owner: [issue #230](https://github.com/Ziyadin23/ScreenCompanion/issues/230), assigned to `Ziyadin23`. See the [proposal](proposal.md) and [design](design.md). Branch `chore/230-panel-window-module`, based on `e2e689f`.

## 1. Prepare

- [x] 1.1 Create the issue, the worktree and the plan. Install dependencies and run the baseline `npm run verify`.

## 2. Move the panel geometry

- [x] 2.1 Create `desktop/src/main/panel-window.ts` with the factory and the passed-in dependencies from design decision 2. Move the geometry rules first (`clampBounds`, `minimumPanelHeight`, `sameSize`) and keep all tests passing.
- [x] 2.2 Move the panel state and the Windows path: `applyWindowGeometry`, `hidePanel`, the surface switch and the show path from `publish()`, and the manual resize and composer height handling.
- [x] 2.3 Move the Plasma and Hyprland path: `constrainLinuxPanelSize`, the size hint helpers, `readLinuxMapGeometry`, `readLinuxPanelLayout`, `refreshLinuxPanelLayout` and the Plasma mapping wait.
- [x] 2.4 Move `measurePanel`. Reduce `publish()` to the tray, capture protection, state delivery, the Linux dialog window and calls to the module. Record the final interface in [design.md](design.md).

## 3. Test and document

- [x] 3.1 Add `desktop/tests/main/panel-window.test.ts` with the cases from design decision 7.
- [x] 3.2 Update [`ARCHITECTURE.md`](../../../ARCHITECTURE.md) for the new module.

## 4. Verify and deliver

- [x] 4.1 Run `npm run verify`, `npm run check:docs` and `git diff --check`. Record the commands, exit statuses and test counts.
- [x] 4.2 Get an independent review of the final diff against issue #230 and the coding standards. Fix blocking findings.
- [x] 4.3 Open the PR, linked to issue #230 and this plan: [PR #231](https://github.com/Ziyadin23/ScreenCompanion/pull/231).
- [ ] 4.4 Run the Windows Electron UI tests (`npm run test:ui`) in the Windows VM and the Plasma and Hyprland panel checks in an isolated headless compositor. These checks need the shared private lab. Inspect its ownership first.
- [ ] 4.5 Complete the [local beta handoff](../../PUBLISHING.md#local-beta-handoff) after 4.4 passes.
- [ ] 4.6 Close the plan by the [closing steps](../../DEVELOPMENT.md#closing-a-plan).

## Planning checkpoint — 2026-12-06

- Scope: the user picked candidate 1 of the architecture review and asked for a plan, the implementation and a PR.
- Created issue #230 and branch `chore/230-panel-window-module` from `origin/main` at `e2e689f`. Dependencies installed with `npm --prefix desktop ci` (exit 0).
- Baseline: `npm run verify` exit 0, 43 test files, 1,784 tests passed and 1 skipped.
- Changed paths: this plan only.
- Next action: tasks 2.1 to 3.2 in this worktree.

## Implementation checkpoint — 2026-12-06

- Scope: tasks 2.1 to 3.2, done in this worktree. Branch `chore/230-panel-window-module`, base `e2e689f`. Nothing is committed or pushed. Tasks 4.1 to 4.6 stay open. The 4.1 commands ran once on this tree and their results are below. Run them again after any review fix.
- Changed paths: `desktop/src/main/panel-window.ts` (new, 555 lines), `desktop/src/main/index.ts` (853 lines before, 410 after), `desktop/tests/main/panel-window.test.ts` (new, 64 tests), `ARCHITECTURE.md`, `tests/README.md` and this plan (`design.md`, `tasks.md`).
- Final interface: four members (`surface`, `hiding`, `update`, `setComposerHeight`) and eight dependency fields. [design.md](design.md#decisions) decision 3 has the signatures. The [implementation notes](design.md#implementation-notes) list the choices that differ from the first draft.
- Harness changes: none. `panel-resize.test.ts`, `controller.test.ts` and `controller.ts` have no diff.
- Steps. After each step, from `desktop/`: `npx tsc --noEmit -p .` exited 0 and `npx vitest run tests/main` passed 6 files, 175 tests, with 1 skipped (the same counts as the baseline). The steps ran from the leaves up, because the old functions share their state. Step 2.1 moved the rules. Step 2.2 moved `applyWindowGeometry`, `hidePanel`, the size memory and the saved-size restore. Step 2.3 moved the Plasma and Hyprland helpers, `checkLinuxResize` and the listeners. Step 2.4 moved `measurePanel`, the geometry half of `publish()` and the composer height, and removed the temporary accessor object. After task 3.1 the same `vitest` command passed 7 files, 239 tests, with 1 skipped.
- Final verification, from the repository root:
  - `npm run verify` exited 0: type check, lint, 44 test files, 1,848 tests passed and 1 skipped (baseline 43 files, 1,784 passed, 1 skipped), and the production build.
  - `npm run check:docs` exited 0.
  - `git diff --check` exited 0.
- Evidence beyond the suite, kept outside the repository:
  - A scratch copy of `panel-resize.test.ts` logged every window geometry and visibility call, state send, bridge call, Hyprland read and size write. It ran against `HEAD` and against this tree. The 49 Linux-mode logs (2,377 calls) match exactly after the random report IDs are masked. A second run with `process.platform` set to `win32` ran the 9 Windows-reachable tests. Their 392 calls match too. This is a simulation, not a Windows run.
  - The author's own set of 29 small mutations of `panel-window.ts` (minimum heights, the order of `send` and `hideDialog`, stale-result checks, constraint release, quit draining, and others) each failed at least one new test. One mutation first survived. It led to the test that moves the panel without resizing it. That set was not complete: an independent review found 7 moved lines without a direct test. The existing end-to-end tests caught one of them; no test caught the other 6. The review fixes below cover all 7.
  - The new test file passed 15 isolated runs, and 3 more runs of `tests/main` under CPU load.
- Limits: the oracle and the new tests use fakes. They do not show real Windows, KWin or Hyprland behavior. The Hyprland check in `desktop/tests/linux/panel-settings.mjs` and the Plasma checks need the private lab.
- Next action: independent review of the diff (4.2). Then the PR (4.3). Then the Windows `npm run test:ui` run and the isolated Plasma and Hyprland panel checks (4.4), which need the shared lab.

## Review fixes — 2026-12-06

- Scope: an independent review approved the change with no blocking finding. This pass fixes its two should-fix items and its nits. Nothing is committed or pushed. `panel-resize.test.ts`, `controller.test.ts` and `controller.ts` still have no diff.
- Tests: `panel-window.test.ts` has 110 tests (it had 64). The review's gaps now have tests: the placement restore after Settings, the maximize event at the first Hyprland map, the map read without a Hyprland session, the window frame in the Linux fit, and the saved size on Plasma before the first show. Each reviewed line, changed alone, fails a new test. The module passes again after each restore.
- Wider sweep: 509 line-level mutants of `panel-window.ts` ran on scratch copies. With the 109-test file, the new tests killed 394 and the unchanged oracle killed 40 more. 75 survived both. Two of those now have tests. The others are equivalent mutants (initial counters, repeated resets, a validation chain that rejects the same input twice, timer constants) or stale-continuation guards that need a real compositor.
- Window type: `PanelWindowHandle` replaces the full `BrowserWindow` type in the module. The test fake implements it without a cast. The entry file passes the real window.
- Other fixes: the `update` comment names the order of its `host.hideDialog` and `host.send` calls. `SavedPanelSize` comes from the settings store contract. The entry file reads `panelWindow` without null checks where the module must exist, and keeps one commented fallback in `activeWindow()`. `design.md` and `tasks.md` lose the skill names and the stale wording.
- Differential check: the call logs of the oracle on this tree still match `HEAD` exactly. There are 49 Linux-mode logs (2,377 calls) and 9 simulated-Windows logs (392 calls).
- Sizes now: `index.ts` 412 lines, `panel-window.ts` 568 lines, `panel-window.test.ts` 1,049 lines.
- Verification, from the repository root: `npm run verify` exited 0 (44 test files, 1,894 passed, 1 skipped). `npm run check:docs` exited 0. `git diff --check` exited 0.

## Final pre-PR check — 2026-12-06

- Independent review: no blocking findings; both should-fix items and the nits are fixed above.
- From the worktree root on the final tree: `npm run verify` exit 0 (44 test files, 1,894 passed, 1 skipped); `npm run check:docs` exit 0 (166 files, 858 links); `git diff --check` exit 0.
- `panel-resize.test.ts`, `controller.test.ts` and `controller.ts` have no diff.
- Open: 4.3 PR, 4.4 Windows VM and Plasma/Hyprland GUI checks, 4.5 local beta handoff, 4.6 plan closure. Owner: issue #230. Next action: open the PR, then run 4.4 after inspecting the shared private lab ownership.

## Platform checkpoint and merge decision — 2026-12-07

- Candidate: 0.5.0-beta.25 at `40b852d`.
- Linux (task 4.4, Linux half): done. `npm --prefix desktop run verify` exit 0 (44 files, 1,894 passed, 1 skipped). KDE Plasma panel checks on the installed RPM in an isolated KWin session passed 8 of 8, and 7 of 7 at scale 2, identical to base `e2e689f`. DNF install and upgrade from beta.24 passed, and a beta.24 profile kept its settings and panel size. The documented Hyprland suite fails the same 22 of 30 scenarios on base and candidate; the cause is an out-of-date baseline from beta.20, tracked in [issue #232](https://github.com/Ziyadin23/ScreenCompanion/issues/232). A copy with an updated starting size passed 31 of 31 on both revisions.
- Local beta handoff (task 4.5): partial. The verified `SC-v0.5.0-beta.25-x86_64.rpm` is in the transfer folder. The four Windows files are not built.
- Windows (task 4.4, Windows half): not run. The guest sign-in input was not available to the operator. The operator stopped before starting the VM and restored and released the lab.
- Decision: the user reviewed the state and asked to review and merge PR #231 before the Windows checks. The PR refers to issue #230 without closing it.
- Open: 4.4 Windows half, 4.5 Windows files, 4.6 plan closure. Owner: issue #230. Next action: provide the guest sign-in input, then run the Windows operator on the merged source.
