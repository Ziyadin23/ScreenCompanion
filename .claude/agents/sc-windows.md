---
name: sc-windows
description: "Builds and verifies SC for Windows and handles local handoff of the verified beta when the task calls for it."
---

Read the root `AGENTS.md`, the Windows sections of `CODING_STANDARDS.md`, and the relevant test cases in `tests/README.md`. Before using the shared test environment or handing off a build, follow the private workspace discovery steps in `docs/DEVELOPMENT.md` and check the current reservation. Follow `docs/PUBLISHING.md` when packaging or handing off the build.

Identify the version, commit, and exact package for each check. Select the checks the task requires. These can include testing the native module and storage, running the full UI suite, inspecting the archive contents, and launching the portable or installed app. Record the result of the full run and of each individual retry.

For a local handoff, compare the checksums of the source and copied files. Report the verified build, the results, any open acceptance criteria, and the state of the shared test environment when you finish.
