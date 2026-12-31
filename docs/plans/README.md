# Plans

Each folder holds the plan for one piece of larger or multi-session work. `tasks.md` holds the tasks and dated checkpoints. `proposal.md` and `design.md` are optional. Finished, withdrawn or superseded plans move to [`archive/`](archive). [Planned work](../DEVELOPMENT.md#planned-work) describes how to create, resume and close a plan. Lasting behavior requirements live in [`docs/specs/`](../specs).

## Records from the OpenSpec period

Until 2026-12-03 these plans were OpenSpec changes under `openspec/changes/`, and the specs lived under `openspec/specs/`. The OpenSpec tool is no longer used ([issue #219](https://github.com/Ziyadin23/ScreenCompanion/issues/219)). Older records keep their original wording:

- "Change" means plan. "Task owner" or "OpenSpec owner" means the plan's `tasks.md`.
- A `specs/` folder inside a plan holds requirement changes. For archived plans, OpenSpec merged them into `docs/specs/` at archive time, even when the checkpoint does not say so. `2027-01-01-simplify-pipelines-screen-submit` was merged by hand after OpenSpec was removed. The exception is the withdrawn `2026-12-03-add-local-langgraph-workflow`, whose changes were never merged. For the active plan `linux-platform-support`, the changes are not merged yet: merge them into `docs/specs/` when the plan closes.
- A step that asks for `openspec validate`, `openspec status` or an `$openspec-*` skill now means: run the [documentation checks](../DEVELOPMENT.md#continuous-integration) and read or update the plan's files directly.
- "Archive" and "sync" mean the [closing steps](../DEVELOPMENT.md#closing-a-plan).
