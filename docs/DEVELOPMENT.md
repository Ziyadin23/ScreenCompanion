# Developing SC

New contributors can start with [Contributing to SC](../CONTRIBUTING.md) and the [architecture overview](../ARCHITECTURE.md). The [document ownership table](#document-ownership) identifies where each policy or reference lives. Internal Orca, issue, worktree, and private-workspace procedures live in the [maintainer workflow](MAINTAINER_WORKFLOW.md).

## Contributor workflow

Report suspected vulnerabilities through the [private security process](../SECURITY.md#report-a-vulnerability-privately). For ordinary work, start from one GitHub issue with an agreed outcome, complete [setup](#setup-and-checks), and read the [rules for the affected area](../CODING_STANDARDS.md#choose-the-rules-for-your-task). Maintainers and coding agents also follow [worktree ownership](#worktree-ownership) and [checkpoints](#checkpoints-and-fresh-sessions).

- **Small bug or focused change.** Write a regression test that fails on the original code. Fix the bug, run the test and affected checks, and link the results and issue in the PR. An independent reviewer checks the final diff against the issue.
- **Larger or multi-session work.** Create or resume a [plan](#planned-work) and track implementation in its `tasks.md`. Continue the plan when it already owns the issue. If a small fix grows or needs a second session, link the plan to the same issue and carry forward the reproduction and verification already done.

An older issue that only proposes a plan can use the small-fix route when it meets those conditions. Its acceptance criteria still apply.

### Completion checklist

Before reporting a task complete:

- Its agreed acceptance conditions are met and the actual final diff has been reviewed.
- Required [checks](#setup-and-checks) passed for the claimed scope; recorded results identify the candidate/environment and limits.
- Affected behavior and development documentation are current in their [owning references](#document-ownership).
- For a small fix, the issue and reviewed PR record the outcome and verification. For planned work, update the [checkpoint](#checkpoints-and-fresh-sessions) and record [closure](#closing-a-plan) or the owner and next action for unfinished tasks.
- Beta application changes have completed the [local beta handoff](PUBLISHING.md#local-beta-handoff). Distribution and publication follow [publishing](PUBLISHING.md).

For a partial handoff, name unfinished work and keep its tasks open. A source merge, target qualification and published release are separate states. Keep unfinished qualification open after a source merge.

## Source layout

See [ARCHITECTURE.md](../ARCHITECTURE.md) for the system flow diagram and step-by-step contributor recipes.

| Path | Responsibility | Nearby checks |
| --- | --- | --- |
| [desktop/src/main](../desktop/src/main) | Startup, controller, windows, capture orchestration, updates and diagnostics | [main tests](../desktop/tests/main) |
| [desktop/src/preload](../desktop/src/preload) and [contracts](../desktop/src/contracts) | Typed renderer bridge, commands, state and shared defaults | Main and renderer tests |
| [desktop/src/renderer](../desktop/src/renderer) | React answer/input, setup, Settings and updates | [renderer](../desktop/tests/renderer), [Windows UI](../desktop/tests/ui) |
| [desktop/src/pipeline](../desktop/src/pipeline) | Extraction, crops, prompts, canonical answers and trusted retries | [pipeline tests](../desktop/tests/pipeline) |
| [desktop/src/providers](../desktop/src/providers) | Stateless service adapters and response parsing | [provider tests](../desktop/tests/providers) |
| [desktop/src/platform](../desktop/src/platform), [native](../desktop/native) | Linux/Windows capture, hotkeys, activation and transport | [platform](../desktop/tests/platform), [Windows](../desktop/tests/windows) |
| [desktop/src/storage](../desktop/src/storage) | Encrypted settings, migration and panel-size persistence | [storage tests](../desktop/tests/storage), Windows vault oracle |
| [desktop/tests/lab](../desktop/tests/lab) | Synthetic visual fixtures and bounded live qualification | [lab reference](../desktop/tests/lab/README.md) |

### Request and IPC flow

The renderer calls the typed `window.sc` bridge in `desktop/src/preload/index.ts`. Main-process `sc:*` IPC handlers in `desktop/src/main/index.ts` validate the sender and values before handing commands to the controller. The controller serializes requests, retains the answer and coordinates capture, pipeline/provider work and window state. Platform and storage boundaries supply native services and encrypted settings. Main publishes state back through the preload subscription; the renderer displays it.

Read the [pipeline contracts](PIPELINE.md), [user behavior](USER_GUIDE.md) and affected-area rules before changing these boundaries. Injected fixtures, native checks, real GUI checks and live model quality establish different results.

## Setup and checks

Use Node.js 22.13 or later (required by the Astryx CLI; the pinned major version lives in `.node-version`). Run the root shortcuts from the repository root (each wraps `npm --prefix desktop`):

```sh
npm run setup        # npm --prefix desktop ci
npm run preview      # npm --prefix desktop run preview:astryx (browser UI, no API key)
npm run preview:ui   # npm --prefix desktop run preview:ui (synthetic panel, no API key)
npm run verify       # npm --prefix desktop run verify
npm run test:preview # npm --prefix desktop run test:preview (browser preview suites)
```

`npm run verify` runs type checking, lint, portable tests and production bundles. You can also run `npm run lint:fix` to apply auto-fixes, `npm run check:version` (`npm --prefix desktop run version:check`) for version consistency, `npm run check:notices` (`npm --prefix desktop run notices:check`) for third-party license notices, and `npm run check:docs` for Markdown links and workflow routing.

[Tests and fixtures](../tests/README.md) own platform commands, prerequisites, GUI isolation and live-run budgets. [Publishing](PUBLISHING.md) owns distribution and the local beta handoff. GUI checks require the documented isolated environment; ordinary setup does not launch the application or contact a model.

### Planned legacy sunset

The frozen C# vault-interoperability fixture (`desktop/tests/windows/interop/legacy/`, requiring the `.NET 10` SDK) and legacy C# DPAPI migration (`%LOCALAPPDATA%\ScreenCompanion\screencompanion.user.key`) remain supported through the 0.5.x beta series. Both are planned for retirement at the **v1.0.0** milestone.

### Continuous integration

[Desktop checks](../.github/workflows/desktop.yml) triggers on `pull_request` and on `push` to `main` and version tags (`v*`, `fedora-v*`). Limiting push triggers to `main` and version tags prevents duplicate PR and feature-branch push runs. A new pull request revision cancels the previous run for that PR through workflow concurrency.

`Desktop checks` keeps the `portable` and `windows-build` check names and adds the `linux-rpm` packaging and `preview` browser jobs. Known Markdown documentation, plans, specs and agent Markdown use the lightweight documentation route. Application, executable tooling, CI and unknown paths require full application checks. A missing or unreadable diff baseline requires the full route too. Documentation failure propagates to the existing named application checks through an explicit gate; it cannot become a successful skip.

Path-gated jobs keep CI focused on changed areas:

- `portable` runs desktop verification, then `version:check` and `notices:check`. Only `notices:check` compares the repository notices file with the installed packages, so a dependency update with old notices fails at that step.
- `preview` runs `npm run test:preview` with Chromium and Google Chrome. It is not a required check yet.
- `linux-rpm` builds and inspects the Fedora x86-64 RPM when application or packaging paths change.
- Windows `.NET 10` legacy vault interoperability tests run only when storage or interop fixture paths change (planned for retirement at `v1.0.0`).
- `.node-version` is the single source of truth for the CI Node.js version.
- [Download stats](../.github/workflows/download-stats.yml) runs daily and on manual dispatch. It counts downloads of app files only (installer and portable EXE, app ZIP and RPM) in published releases, and writes `downloads.json` for the README badge and a daily `history.csv` to the `stats` branch. Updater metadata, checksums, licenses and source archives are not counted. The total counts downloads, not people, and includes maintainer test downloads. The badge shows "resource not found" until the first run creates the `stats` branch; start the workflow once by hand after setup. Pull requests that change [the script](../.github/scripts/download-stats.mjs) run its tests.
- `.github/dependabot.yml` schedules dependency updates. Astryx has its own group, because its updates also need `npm --prefix desktop run theme:build` and a regenerated [agent guide](../desktop/AGENTS.md).
- `.github/CODEOWNERS` assigns review ownership and `.github/ISSUE_TEMPLATE/` plus `.github/PULL_REQUEST_TEMPLATE.md` standardize issue and PR intake.

Run the lightweight checks from the repository root:

```sh
npm run check:docs
git diff --check
```

`npm run check:docs` runs `node .github/scripts/workflow-checks.mjs selftest` and `node .github/scripts/workflow-checks.mjs docs`. The documentation checker resolves local Markdown links, heading anchors and HTML image sources such as the README logo. Review external URLs and factual claims against their owning sources.

## Planned work

Larger or multi-session work uses a plan: a folder under [`docs/plans/`](plans) named after the outcome, such as `docs/plans/verify-windows-mixed-dpi/`. No tool is required.

- `tasks.md` is required. It holds numbered checkbox tasks and the dated [checkpoints](#checkpoints-and-fresh-sessions).
- `proposal.md` (why and what) and `design.md` (how, decisions and alternatives) are optional. Add them when the work needs agreement before implementation.
- Link the plan from its GitHub issue, and the issue from the plan.

Read the plan files and the relevant [specs](specs) before resuming. Finished planning files do not mean finished implementation: read progress from the checked tasks and the latest checkpoint. The [completion checklist](#completion-checklist) distinguishes task completion, handoff and publication.

[`docs/specs/`](specs) records lasting behavior requirements by capability. When planned work changes lasting behavior, update the matching `docs/specs/<capability>/spec.md` in the same PR.

### Closing a plan

The implementing agent owns closure as part of the accepted delivery scope. When the whole plan meets its acceptance conditions, tracked tasks and required review, close it before reporting completion; a separate user reminder is unnecessary. A verified local result can be archived before source publication. Respect an explicit request to keep the plan active or to stop at planning or a partial result.

1. Check the actual acceptance evidence and task counts. Resolve discrepancies before closure; preserve candidate and environment limits.
2. Update `docs/specs/` for any lasting behavior the plan changed.
3. Move the folder to `docs/plans/archive/YYYY-MM-DD-<name>/` with its checkpoint intact. Repair incoming links and relative links inside the moved files, then run the [documentation checks](#continuous-integration) and `git diff --check` against the final tree.
4. Record the archive path and verification results in the archived `tasks.md`; refresh status/card navigation and report the result's local or published state separately.

To withdraw a plan, add a dated withdrawal note at the top of `tasks.md`, leave unfinished tasks unchecked and archive it the same way.

Keep a plan active while its acceptance conditions, tasks or review prevent closure. Its checkpoint must name the concrete reason, responsible owner and next action. Keep any work that can only start after closure in a plain follow-up list outside the tracked tasks, so the plan can close without marking unfinished work complete. Closure grants no additional permission to publish, merge, release or perform lab operations.


## Document ownership

| Owner | Content |
| --- | --- |
| [README](../README.md), [package manifest](../desktop/package.json) | User introduction/publication status; current source version and commands |
| [Contributing](../CONTRIBUTING.md), [Code of conduct](../CODE_OF_CONDUCT.md) | Public contribution quick start, PR guidance and community standards |
| [Architecture](../ARCHITECTURE.md) | System flow diagram, codebase layers and contributor recipes |
| [Security policy](../SECURITY.md) | Security maintenance scope, private vulnerability reports and coordinated disclosure |
| [Agent routing](../AGENTS.md), [standards](../CODING_STANDARDS.md) | Entry points; shared and affected-area engineering rules |
| This guide, [maintainer workflow](MAINTAINER_WORKFLOW.md), [status](STATUS.md) | Contributor navigation/setup; internal Orca/issue/private-lab procedures; dated status overview |
| [User guide](USER_GUIDE.md), [pipeline](PIPELINE.md) | User behavior/privacy; request/configuration contracts |
| [Tests](../tests/README.md), [verification](VERIFICATION.md) | Commands/fixtures; candidate-specific outcomes and unresolved gates |
| [Publishing](PUBLISHING.md), [releases](releases), [history](history) | Distribution; version notes; dated technical history |
| [Plans](plans), [specs](specs) | Accepted decisions, implementation tasks/checkpoints; lasting behavior requirements |

Track plans and specs together with their work. Existing ignored outputs (`bin/`, `obj/`, `publish/`, `node_modules/`, desktop bundles/packages/native build outputs) stay local. Inspect ownership before cleanup; workflow organization does not authorize deleting local artifacts. Historical C# application source and release assets remain in existing tags; only the frozen test vault oracle remains in the current tree.

## Maintainer and agent workflows

The subsections below summarize internal workflows owned by [MAINTAINER_WORKFLOW.md](MAINTAINER_WORKFLOW.md). External contributors do not need Orca or a private workspace.

### Orca setup

Configure Orca repository setup (`npm --prefix desktop ci`) and Codex startup in [Orca setup](MAINTAINER_WORKFLOW.md#orca-setup).


### GitHub Issues and Orca Tasks

Use one GitHub issue and Orca worktree per independently deliverable outcome. See [GitHub Issues and Orca Tasks](MAINTAINER_WORKFLOW.md#github-issues-and-orca-tasks).

### Worktree ownership

Use one writing task per worktree, follow `<type>/<issue-or-topic>` branch naming, and keep the primary checkout clean for coordination. See [Worktree ownership](MAINTAINER_WORKFLOW.md#worktree-ownership).

### Checkpoints and fresh sessions

Record scope, changed paths, verification results, and next actions at task boundaries in the plan's `tasks.md`, the PR or the handoff message. See [Checkpoints and fresh sessions](MAINTAINER_WORKFLOW.md#checkpoints-and-fresh-sessions).

### Orca cards

Keep Orca card status aligned with the task owner and link the issue or PR. See [Orca cards](MAINTAINER_WORKFLOW.md#orca-cards).

### Private workspace discovery

Locate the primary checkout's parent private workspace with `git rev-parse --path-format=absolute --git-common-dir` before release, VM, local beta delivery, or physical-device work. See [Private workspace discovery](MAINTAINER_WORKFLOW.md#private-workspace-discovery).
