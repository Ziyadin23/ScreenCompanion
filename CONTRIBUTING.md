# Contributing to SC

Thank you for your interest in SC. Bug reports, documentation improvements, and focused code changes are welcome.

> **No special hardware or paid account is required.** You do not need an API key, Windows VM, Fedora host, or .NET SDK to contribute to the UI, pipeline, providers, or documentation. Run the portable suite on Windows, Linux, or macOS. Maintainers run Windows and Fedora hardware checks on your pull request.

By participating in this project, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## 5-minute quick start

Install **Node.js 22.13 or later** (matching [`.node-version`](.node-version)) and npm. Fork the repository, clone your fork, and run from the repository root:

```sh
npm run setup
npm run preview       # or npm run preview:ui (synthetic panel, no API key)
npm run verify
```

What these commands do:

- `npm run setup` installs desktop dependencies (`npm --prefix desktop ci`).
- `npm run preview` opens the Astryx Settings and Setup UI in your browser with synthetic data.
- `npm run preview:ui` launches the synthetic Electron desktop panel with no API key.
- `npm run verify` runs TypeScript type checking, ESLint, portable Vitest suites, and production builds.
- `npm run lint:fix` fixes auto-fixable lint issues.
- `npm run check:docs` validates local Markdown links, heading anchors, and workflow routing rules.

Documentation-only pull requests can skip `npm run setup` and run `npm run check:docs` plus `git diff --check`.

## Find work

- Browse [`good first issue`](https://github.com/Ziyadin23/ScreenCompanion/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) for approachable starter tasks.
- Browse [`help wanted`](https://github.com/Ziyadin23/ScreenCompanion/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) for open issues ready for contributors.
- Ask questions or propose ideas in [GitHub Discussions](https://github.com/Ziyadin23/ScreenCompanion/discussions).
- Search [open and closed issues](https://github.com/Ziyadin23/ScreenCompanion/issues) and check [project status](docs/STATUS.md) before you start, then comment on the issue you want to take so work is not duplicated.

When you file a bug report, use the issue forms in [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE/). Include the SC version, OS (and Fedora release, desktop, and Wayland/X11 session on Linux), steps to reproduce, expected and actual behavior, and any diagnostic code or report ID.

## Pull request workflow

**A normal GitHub issue and pull request are enough.** For larger or multi-session work, create or reuse a [plan](docs/DEVELOPMENT.md#planned-work) and link it from the issue. Coding agents start with [AGENTS.md](AGENTS.md).

1. **Create a branch from `main`.** Name it `<type>/<issue-or-topic>` using `feat/`, `fix/`, `docs/`, `chore/`, or `release/`:

   ```sh
   git switch -c fix/short-task-name
   ```

2. **Read the rules for your area.** Check [ARCHITECTURE.md](ARCHITECTURE.md) for the codebase map and [CODING_STANDARDS.md](CODING_STANDARDS.md#choose-the-rules-for-your-task) for area rules.
3. **Write tests for your change.** For a bug fix, add a regression test that fails before your fix and passes after it. Keep changes focused on one outcome.
4. **Verify locally.** Run `npm run verify` for code changes (and `npm run lint:fix` if lint reports fixable issues), or `npm run check:docs` and `git diff --check` for documentation-only changes.
5. **Open a pull request against `main`.** Complete [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md), link the issue, list the commands and OS you tested, note any unrun platform checks, and attach synthetic screenshots for visible UI changes.
6. **Keep "Allow edits by maintainers" enabled** so maintainers can rebase or apply small review fixes quickly.

Portable checks use synthetic fixtures and prove TypeScript, lint, unit-test, and bundle correctness. They do not establish Windows native, DPAPI, recording-exclusion, Fedora Wayland, or live-model behavior. Report any platform checks you could not run; maintainers run them on your PR.

## Privacy and security

- **Keep secrets and private content out of public contributions.** Never paste API keys, settings vaults, real question content, private screen captures, recordings, or lab account details into issues, pull requests, screenshots, or test fixtures. Use only synthetic data.
- **Report vulnerabilities privately.** Do not open a public issue or PR for a suspected security issue. Follow [SECURITY.md](SECURITY.md) instead.
- **Preserve licensing.** Keep the project [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) intact.

## Further reading

- [ARCHITECTURE.md](ARCHITECTURE.md) — system flow, directory map, and step-by-step contributor recipes.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community expectations and reporting.
- [CONTRIBUTORS.md](CONTRIBUTORS.md) — people who contributed and what they did.
- [CODING_STANDARDS.md](CODING_STANDARDS.md) — engineering rules by area.
- [tests/README.md](tests/README.md) — portable, Windows native, UI, preview, and Linux test suites.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — full development reference, CI routing, and document ownership.
- [docs/MAINTAINER_WORKFLOW.md](docs/MAINTAINER_WORKFLOW.md) — Orca, issues, worktrees, checkpoints, and private lab procedures for maintainers and coding agents.
