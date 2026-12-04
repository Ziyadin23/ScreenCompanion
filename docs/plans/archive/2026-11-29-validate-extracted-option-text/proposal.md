## Why

[Issue #60](https://github.com/Ziyadin23/ScreenCompanion/issues/60) reports that the Thorough extractor changes missing and non-string option text into empty strings. This sends incomplete task content to the answering model.

## What changes

- Reject any supplied option whose text is missing or is a non-string value at the extraction stage, including options in non-choice tasks.
- Preserve valid strings exactly, including an empty string for an image option with valid referenced visual evidence.
- Verify the production pipeline with synthetic inputs and preserve existing request budgets, task ordering, answer validation and cleanup.

This change enforces the existing extraction schema. The earlier frozen fix and pilot results remain with the [workflow checkpoint](../2026-12-03-add-local-langgraph-workflow/tasks.md#workflow-and-pilot-checkpoint--2026-11-19).
