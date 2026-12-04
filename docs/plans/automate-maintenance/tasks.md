# Tasks

Follow the [proposal](proposal.md). The bots live in Orca on the maintainer's computer. This plan changes no application behavior.

## 1. Create the bots

- [x] 1.1 Create the **SC PR review** bot from Orca's `pr-review` template. It watches open pull requests in Ziyadin23/ScreenCompanion, follows the proposal's rules and comment templates, and uses the `sc-reviewer` subagent for the independent review.
- [x] 1.2 Create the **SC dependencies** bot. It watches Dependabot pull requests, asks Dependabot to rebase, regenerates `THIRD_PARTY_NOTICES.txt`, runs `npx astryx upgrade --from <old>` for Astryx updates, and reports updates that cannot install or no longer apply.
- [x] 1.3 Create the **SC community** bot. It welcomes new issues and discussions, asks for missing details, adds labels, finds duplicates and drafts release notes on request.
- [x] 1.4 Record each bot's name and Orca address in the checkpoint below.

## 2. Supervised trial

- [ ] 2.1 Run each bot on the next three real items. The bot drafts every comment, approval and merge, and the maintainer approves each one.
- [ ] 2.2 Record in the checkpoint what each bot got wrong and what it missed. Update the bot's instructions and the proposal.

## 3. Repository support

- [ ] 3.1 Add `good first issue` and `help wanted` labels to suitable open issues, so the community bot and new contributors can find them.
- [ ] 3.2 Add a short "How we review" section to `CONTRIBUTING.md`: who reviews, how long it takes, and that maintainers may update the branch.
- [ ] 3.3 Decide whether path labels (`desktop`, `linux`, `windows`, `docs`, `dependencies`) use a GitHub Action instead of a bot. If yes, add it through its own pull request.
- [ ] 3.4 Add a GitHub connector to each new bot in its Orca settings. Then replace the hourly checks with GitHub event triggers (`github.pr_opened`, `github.pr_pushed`, `github.ci_finished`, `github.issue_opened`).

## 4. Less supervision

- [ ] 4.1 After a clean trial, let the thank-you comments post without approval. Merges, closes and "changes requested" reviews still need approval.
- [ ] 4.2 Decide whether green patch and minor Dependabot updates can merge without approval. Record the decision.

## Checkpoint — 2026-12-04

- The maintainer asked for a plan to automate pull request review and related work, delegated to Orca bots or subagents, with friendly comments that thank contributors.
- Evidence for the proposal: 17 pull requests between #205 and #226 handled manually from 2026-12-01 to 2026-12-04, including fork CI approvals, branch updates, one conflict between #221 and #222, notices regeneration for #209 and three closed Dependabot updates.
- An earlier proposal card for the SC PR review bot was not accepted, so no new bot exists yet. The existing bots are Workspace cleanup and Unreviewed agent work.
- Next: task 1.1–1.3. The maintainer accepts each proposal card in Orca.

## Checkpoint — 2026-12-04, bots created

- The maintainer accepted the three proposal cards. Bots, all on Claude: **SC PR review** (`bot:d649d769-41a6-42b6-bcb5-b20de67bd92b`), **SC dependencies** (`bot:77e97ef8-88a8-481a-bb8e-0cf1f8027009`) and **SC community** (`bot:a232ed48-585c-42f2-898a-ac5f03d7eb65`).
- The bots have no GitHub connector yet, so Orca refuses GitHub event triggers. Until task 3.4, they run on schedules. An hourly automation starts only when its precheck (a `gh` query) finds an item updated in the last 65 minutes.
- Automations, all reporting to the bot's own chat: SC PR review, "Daily PR summary" (09:00) and "Hourly PR watch"; SC dependencies, "Daily dependency check" (09:15, only when Dependabot pull requests are open); SC community, "Hourly issue watch" and "Daily discussions check" (09:30).
- Every prompt forbids posting, approving CI runs, merging and closing without the owner's approval in the bot's chat. This is the supervised trial in task 2.1.
- The bots run only while Orca runs on the maintainer's computer.
- Next: task 2.1, the supervised trial on the next three items; task 3.4 when the connectors are added.
