# Agent tools

Tools for work with coding agents in this repository: which to use and which are not needed. Checked on 2027-01-02 at `f4f4331`.

This page changes no tool. Each next step is a recommendation until the maintainer selects it as work.

## Use

| Tool | Job | Next step |
| --- | --- | --- |
| [`AGENTS.md`](../AGENTS.md) | The only instruction file. Claude Code, Codex, OpenCode, Antigravity and Copilot CLI read it. | Do not add `CLAUDE.md`. By default, Claude Code then [ignores `AGENTS.md`](https://code.claude.com/docs/en/memory#agents-md). In the maintainer guide, write "start the agent" in place of "start Codex". |
| [Orca](MAINTAINER_WORKFLOW.md#orca-setup) | One worktree for each task. | Add an [`orca.yaml`](https://orca.dev/docs/model/orca-yaml) file with `scripts.setup: npm --prefix desktop ci` and `setupAgentStartupPolicy: wait-for-setup`. Today, each computer needs these settings by hand. Orca skips the command until you approve it for this repository. |
| `sc-*` agent profiles | Instructions for five roles: coordinator, desktop, Linux, Windows and reviewer. | Track `.claude/agents/sc-*.md` in Git. The [maintenance plan](plans/automate-maintenance/proposal.md) uses `sc-reviewer`, but a new clone does not contain it. |
| GitHub issues and `gh` | Tasks, pull requests and check results. | None. |
| [Markdown plans](DEVELOPMENT.md#planned-work) | Larger or multi-session work. | None. |
| `npm run verify`, `npm run test:preview`, `npm run check:docs` | Proof before a pull request. | None. |
| Astryx CLI and its [agent guide](../desktop/AGENTS.md) | Setup and Settings interface. | After an Astryx update, refresh the guide with `npx astryx init --agent codex`. This option writes only `AGENTS.md`. |
| [`DESIGN.md`](../DESIGN.md) | Look of the app. | Update it for [PR #239](https://github.com/Ziyadin23/ScreenCompanion/pull/239). It still describes "Show API key" as a checkbox, but the app uses a switch. Then link it from `desktop/AGENTS.md`, because no guide links to it. |
| Orca bots: SC lead, SC PR review, SC dependencies, SC community | Daily digest, reviews, dependency updates and new issues. | Finish [task 1.5](plans/automate-maintenance/tasks.md). SC lead now exists. Send the daily reports of the other bots to SC lead only. |

## Not needed

| Tool | Reason | Next step |
| --- | --- | --- |
| OpenSpec | Markdown plans replaced it in [PR #220](https://github.com/Ziyadin23/ScreenCompanion/pull/220). | Delete the local command. Update or delete local skills that still use it. |
| LangGraph workflow | It was unused and was removed in [PR #218](https://github.com/Ziyadin23/ScreenCompanion/pull/218). Orca runs the agents. | Update or delete local skills that still use it. |
| `desktop/GEMINI.md` | It only imports `AGENTS.md`. Antigravity [reads `AGENTS.md` directly](https://antigravity.google/docs/rules). | Delete it. A plain `npx astryx init` can create it again, so use the option in the first table. |
| `.impeccable/design.json` | This 50 KB file feeds the live panel of the Impeccable design tool. No SC script or guide uses it. It dates from 2026-11-13 and is out of date. | Delete it. Impeccable can generate it again. |
| CI rules for `.opencode/`, `tools/` and skill folders | No tracked file uses these paths. | Delete the rules and their test cases in `workflow-checks.mjs`. Add a rule for `.claude/agents/` if the profiles are tracked. |
| `@testing-library/jest-dom` | No test imports it, but Dependabot still updates it. | Uninstall it. The portable checks pass without it. |
| Daily discussions check of SC community | All 25 completed runs found nothing. The repository has no discussions. | Turn it off until the first discussion. |
| Vercel and Codex review apps on GitHub | Vercel has no deployment here. The Codex app last reviewed a pull request on 2026-12-03, and one of its two reviews stopped at a usage limit. | Remove this repository from the access list of both apps. |
| MCP servers | `gh` and Playwright cover the current work. | Do not add one before a task needs it. |
| General design skills | They bring their own style. SC uses Astryx and `DESIGN.md`. | Do not use them for the SC app. |

## Before you add a tool

1. Name the task that fails without it.
2. Try it on one real task.
3. Add it to this page in the same pull request, and remove the tool that it replaces.
