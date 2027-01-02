# Maintainer and agent workflow

This document owns internal maintainer and coding-agent procedures: Orca workspaces, GitHub issues, worktree ownership, session checkpoints, and private workspace discovery. [Planned work](DEVELOPMENT.md#planned-work) stays in the development guide.

External contributors do not need Orca or a private workspace. Start with [Contributing to SC](../CONTRIBUTING.md) and [Developing SC](DEVELOPMENT.md).

[Agent tools](AGENT_TOOLS.md) lists the tools to use and the tools that are not needed.

## Orca setup

In Orca, start Codex directly in the issue worktree.

The root [`orca.yaml`](../orca.yaml) runs `npm --prefix desktop ci` in each new worktree and starts the agent after successful setup. Orca skips this command until you approve it in Orca, and again after the command changes. On the command line, `--setup run` runs it without the approval. Keep the setup script in the Orca repository settings empty, because a local script replaces the one in `orca.yaml`. Keep other repository and account settings unchanged.

Inspect the setup terminal before starting implementation. A running agent does not establish successful dependency installation. A nonzero setup exit blocks implementation: record the failure in the task owner/card and repair setup before continuing. An explicit setup skip is appropriate only when the task does not need dependencies or the same checkout has a recorded successful installation.

## GitHub Issues and Orca Tasks

GitHub Issues is the entry point for agreed independent work suitable for public reporting. Follow the [security policy](../SECURITY.md#report-a-vulnerability-privately) for suspected vulnerabilities. The issue describes the outcome and acceptance conditions and opens its worktree in Orca Tasks. When work needs a plan, its `tasks.md` owns the detailed steps.

After scope is settled, the agent publishes or reuses the issue and assigns it to the verified `Ziyadin23` account as part of the requested workflow. This standing instruction covers scoped task publication/assignment. The issue does not authorize additional implementation, paid model usage, lab changes or releases; those retain their existing scope and approvals. Exploration and unaccepted audit recommendations remain discussion/evidence until selected as work.

**Choose the issue boundary.** Use one issue and worktree per independently deliverable outcome. A plan may span several such issues, as Linux tasks #14–#20 do.

**Prepare the issue.** Describe the expected and observed behavior, affected platform, acceptance conditions and relevant dependencies. For planned work, link the plan and task IDs, or identify planning or publication as the next step.

**Publish and verify.** Search open and closed issues by outcome first. Reuse the matching issue when possible. A follow-up to a closed issue needs distinct remaining work. Read back the body, assignee and state after publication. If the create response is ambiguous, check GitHub before retrying. For planned work, include a stable marker such as `<!-- sc-task:plan-name:task-group -->` and record the issue in its plan. Preserve unrelated assignees, labels and issue content. Use the GitHub connector or `gh issue create --body-file <file> --assignee Ziyadin23`. Keep private lab data and credentials out of issues.

**Start from Orca:** open Tasks, select the GitHub source/repository and the assigned/open issues filter, refresh if necessary, then select the issue and create/start its worktree. Use the account that has repository access. An issue successfully read back on GitHub is publication proof; visible appearance in Tasks requires observing the installed UI. UI labels and active filters may differ. Reuse an already linked worktree before creating a second one.

A CLI alternative is available when the UI is inconvenient. Replace the placeholders and use the executable selected by the `orca-cli` skill:

```sh
orca-ide worktree create --repo name:ScreenCompanion --name issue-N-short-name --no-parent --reference https://github.com/Ziyadin23/ScreenCompanion/issues/N --json
```

The issue reference is attached during workspace creation. Start Codex when requested and follow the [contributor workflow](DEVELOPMENT.md#contributor-workflow). An issue with an existing owner, such as [#14](https://github.com/Ziyadin23/ScreenCompanion/issues/14), resumes its matching plan task.

Link the PR and write "Closes #N" only when it satisfies the entire issue. Write it as plain text. GitHub ignores closing keywords inside backticks, and the issue then stays open after the merge. For a partial delivery, reference the issue and record the remaining acceptance conditions. The Orca card points to the issue or PR.

## Worktree ownership

Start from the matching GitHub task issue and use one writing task per worktree. Name branches `<type>/<issue-or-topic>` using `feat/`, `fix/`, `docs/`, `chore/` or `release/` (for example, `fix/174-portable-readme`). Base independent work on the repository default branch; use parent/stacked branches only when that dependency is intended. Keep the primary checkout available for coordination and read-only inspection. Before edits, run `git status` and read the existing handoff. If required planning is uncommitted elsewhere, carry those specific files explicitly and record their origin; preserve the original checkout. New worktrees contain committed source, not another checkout's dirty files.

When work must share a checkout, agree on the owner and touched paths before writing. Preserve unrelated changes and include only task-owned paths in any authorized commit. Link an existing plan from the issue or PR. Parallel lab/VM work must first inspect the shared private context for resource ownership.

## Checkpoints and fresh sessions

A small fix records its test results and review in the PR. For planned work, update the plan's `tasks.md` at task boundaries and before transferring or restarting work. Record the following information.

- Accepted scope and decisions, including what the user authorized.
- Changed paths, branch/base revision and current dirty/committed state.
- Exact verification commands, exit statuses, results and candidate/environment limits.
- The next task and any unresolved decision, blocker or approval.

When no task record exists, use the handoff message for this contract. Resume by reading that record, current rules and actual Git status; treat unrecorded decisions and approvals as unknown. Use the Orca session history to recover missing context; persist the recovered decision in the plan's `tasks.md` before relying on it later. Start a fresh session at a recorded task boundary when a new task or stale conversation context warrants it.

Update the [status overview](STATUS.md) when a result changes a listed workstream, candidate or release. Preserve the source and environment of earlier evidence.

## Orca cards

Use `todo` for queued work, `in-progress` for execution, `in-review` for a reviewable result and `completed` only for the card's verified scope. Agent inactivity describes process state; inspect the plan's `tasks.md` or the PR before choosing task status.

Link the issue or PR from the card. Update its status or blocker when the next action changes. Detailed checks live in the PR for a small fix and in `tasks.md` for planned work.

## Private workspace discovery

From any checkout:

```sh
git rev-parse --path-format=absolute --git-common-dir
```

The common `.git` directory is inside the primary checkout. Go one directory
above that checkout to find the private workspace and its `AGENTS.md`,
`CODING_STANDARDS.md` and `PROJECT_CONTEXT.md`. This works from a linked
worktree as well. Read the relevant guidance there before release, local beta
delivery, VM or physical-device work.

Keep private context, credentials, vaults, bundles, lab identifiers and recordings there, outside Git and release assets. If the private workspace is unavailable, public/portable work may continue; operations dependent on its state wait for the missing guidance. Do not create a replacement private context beside a worktree.
