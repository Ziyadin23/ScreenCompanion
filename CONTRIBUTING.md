# Contributing to SC

Bug reports, documentation improvements and focused code changes are welcome.
This guide is the starting point; the [development guide](docs/DEVELOPMENT.md)
owns the full workflow and source map.

## Choose or report a task

For a suspected vulnerability, follow the [security policy](SECURITY.md) and
report it privately. Do not include vulnerability details in public issues or PRs.

Search [open and closed issues](https://github.com/Ziyadin23/ScreenCompanion/issues)
before starting. Check [project status](docs/STATUS.md) for current work and its
existing plan, then comment on the issue you want to take so work is not duplicated.
For a new task, use the GitHub issue forms (`.github/ISSUE_TEMPLATE/`) to describe
the problem, intended outcome and how to verify it. Agree the scope before implementation.

For a bug, include the SC version, OS, steps to reproduce, expected and actual
behavior, and any diagnostic code/report ID. For Fedora, include the release,
desktop (KDE Plasma or Hyprland) and session type (Wayland or X11). For a
shortcut problem, name the action and how you triggered it. Prefer a small synthetic example.
Keep API keys, settings vaults, real question content, recordings and lab account
details out of public issues, PRs and fixtures. Use only synthetic material in
screenshots you attach.

## Prepare a checkout

Fork the repository, clone your fork and create a branch from current `main`
using `<type>/<issue-or-topic>` (`feat/`, `fix/`, `docs/`, `chore/` or `release/`):

```sh
git clone https://github.com/YOUR-USERNAME/ScreenCompanion.git
cd ScreenCompanion
git switch -c fix/short-task-name
```

Sync an existing fork with upstream `main` before branching.
Use one branch/worktree per task and preserve unrelated local changes. Application
source is under `desktop/`; development requires **Node.js 22.13 or later** (matching
`.node-version`) and npm.
A public checkout is enough for portable and documentation work. Maintainers
coordinate checks that need private lab access.

## Choose a workflow

Read the [rules for your task](CODING_STANDARDS.md#choose-the-rules-for-your-task).
For a small bug with clear expected behavior, write a regression test that fails
on the original code, fix it, and show that the test passes. Link the issue and
test results in the PR and have someone independently review the fix.

For larger or multi-session work, create or reuse an [OpenSpec change](docs/DEVELOPMENT.md#openspec-lifecycle).
Continue an active change if it already covers the issue. If a small fix grows,
keep the same issue and link the change there. Codex users start with [AGENTS.md](AGENTS.md).

## Check your change

For application changes, run these commands from the repository root:

```sh
npm --prefix desktop ci
npm --prefix desktop run verify
```

This checks types, lint, portable tests and production bundles. Portable checks
use synthetic fixtures and need no real API key. CI also runs `npm --prefix desktop run version:check`
and `npm --prefix desktop run notices:check` (see [development guide](docs/DEVELOPMENT.md#continuous-integration)).
Add or update meaningful tests for changed behavior; a bug fix should cover its reproduction.

For Markdown-only changes, dependency installation can be skipped. Run the pinned
OpenSpec CLI version from `.github/tool-versions.json`:

```sh
node .github/scripts/workflow-checks.mjs selftest
node .github/scripts/workflow-checks.mjs docs
npx --yes @fission-ai/openspec@1.16.0 validate --all --strict --no-interactive
git diff --check
```

The [test guide](tests/README.md) owns Windows native/DPAPI/UI and isolated Linux
desktop prerequisites. Follow the affected-area requirements and report any
checks you could not run. Portable success alone does not establish native,
recording-exclusion or live-model behavior. Coordinate paid provider campaigns
and private lab checks with a maintainer before running them.

## Send a pull request

Open the PR against `main` and complete the pull request checklist
(`.github/PULL_REQUEST_TEMPLATE.md`). Include:

- The linked issue and any OpenSpec change that owns the work.
- The problem and resulting behavior, with a short example when useful.
- Verification commands, results and the platform tested, including unrun checks.
- Synthetic screenshots for visible UI changes, without real credentials or content.

`.github/CODEOWNERS` assigns repository review ownership, and
`.github/dependabot.yml` manages scheduled dependency update PRs. Keep your PR
focused on one outcome and avoid unrelated formatting or dependency updates.
Review your final diff, respond to feedback and keep the branch current;
required CI checks must pass before integration. CI may run additional checks
even for a documentation contribution.

Maintainers coordinate private qualification, runnable beta handoffs and release
publication through the [development](docs/DEVELOPMENT.md#completion-checklist)
and [publishing](docs/PUBLISHING.md) guides. State the scope your evidence proves
and leave unfinished qualification explicit. Preserve the project's [license](LICENSE)
and [third-party notices](THIRD_PARTY_NOTICES.txt).
