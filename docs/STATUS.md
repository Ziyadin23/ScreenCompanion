# SC project status

Snapshot updated **2027-01-02 UTC**. Application source is **0.5.0-beta.25**.

This page is a short overview. [GitHub issues](https://github.com/Ziyadin23/ScreenCompanion/issues) own the open work, and [verification](VERIFICATION.md) owns the test results. The [status page of 2026-12-03](history/status-2026-12-03.md) keeps the earlier workstreams and their evidence.

## Versions

| Edition | Version | Evidence |
| --- | --- | --- |
| Latest published Windows beta | v0.5.0-beta.16 | [Release notes](releases/v0.5.0-beta.16.md) |
| Latest published Fedora beta | fedora-v0.5.0-beta.23 | [Release notes](releases/fedora-v0.5.0-beta.23.md) |
| Latest complete local handoff, Windows and Fedora | 0.5.0-beta.24 | [Beta.24 checks](VERIFICATION.md#beta24-local-handoff) |
| Latest partial local handoff, Fedora only | 0.5.0-beta.25 | [Platform checkpoint](plans/extract-panel-window-module/tasks.md#platform-checkpoint-and-merge-decision--2026-12-07) |
| Latest stable, previous C# application | v0.4.14 | [Release](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.4.14) |

SC supports Windows 11 x64 and Fedora 44 x86-64 with KDE Plasma or Hyprland on Wayland. [Platform support](VERIFICATION.md#platform-support)

Application changes merged after the beta.25 RPM was built, so the next build needs a new version. [Issue #245](https://github.com/Ziyadin23/ScreenCompanion/issues/245) owns it.

## Active plans

| Plan | State | Next action |
| --- | --- | --- |
| [Panel window module](plans/extract-panel-window-module/tasks.md) | Needs verification. [PR #231](https://github.com/Ziyadin23/ScreenCompanion/pull/231) is merged. | Run the Windows UI tests, then complete the beta handoff ([#230](https://github.com/Ziyadin23/ScreenCompanion/issues/230), [#245](https://github.com/Ziyadin23/ScreenCompanion/issues/245)). |
| [Desktop interface polish](plans/polish-desktop-interface/tasks.md) | Needs verification. [PR #239](https://github.com/Ziyadin23/ScreenCompanion/pull/239) is merged. | Run the Windows and Linux GUI checks, then complete the beta handoff ([#235](https://github.com/Ziyadin23/ScreenCompanion/issues/235), [#245](https://github.com/Ziyadin23/ScreenCompanion/issues/245)). |
| [Linux platform support](plans/linux-platform-support/tasks.md) | Needs verification. One task remains. | Test capture with two physical monitors ([#14](https://github.com/Ziyadin23/ScreenCompanion/issues/14)). |
| [Visual identity](plans/refresh-visual-identity/tasks.md) | Needs verification. New icon and README in [PR #265](https://github.com/Ziyadin23/ScreenCompanion/pull/265), new website in [website PR #5](https://github.com/Ziyadin23/screencompanion-website/pull/5). | Upload the link preview, check the icons on Windows 11 and Fedora 44, then complete the beta handoff ([#245](https://github.com/Ziyadin23/ScreenCompanion/issues/245)). |
| [Maintenance automation](plans/automate-maintenance/tasks.md) | In development. | Create the coordinator bot, then run the supervised trial. |

## Unfinished work

| Area | Issues |
| --- | --- |
| Next beta | [#245](https://github.com/Ziyadin23/ScreenCompanion/issues/245) beta.26 checks and delivery |
| Windows | [#7](https://github.com/Ziyadin23/ScreenCompanion/issues/7) recorder exclusion · [#8](https://github.com/Ziyadin23/ScreenCompanion/issues/8) live answer quality (paid calls are paused) · [#12](https://github.com/Ziyadin23/ScreenCompanion/issues/12) two monitors with different scales · [#39](https://github.com/Ziyadin23/ScreenCompanion/issues/39) clean Windows 11 machine |
| Linux | [#14](https://github.com/Ziyadin23/ScreenCompanion/issues/14) capture with two physical monitors · [#254](https://github.com/Ziyadin23/ScreenCompanion/issues/254) one unexplained **Back** click failure in the Hyprland tests |
| Product and docs | [#178](https://github.com/Ziyadin23/ScreenCompanion/issues/178) cold-start time |

Issues #7, #8, #12 and #39 started with earlier betas. Their old plans are [archived](plans/archive) as superseded. Test the current candidate when you continue one of them.

## Recent completions

- **2027-01-02** — The README has pictures and a shorter structure ([#223](https://github.com/Ziyadin23/ScreenCompanion/issues/223)). The portable ZIP readme works without the repository ([PR #249](https://github.com/Ziyadin23/ScreenCompanion/pull/249)). Settings keeps the whole focus outline ([PR #250](https://github.com/Ziyadin23/ScreenCompanion/pull/250)). The Hyprland panel tests pass again ([#232](https://github.com/Ziyadin23/ScreenCompanion/issues/232)). Hosted checks run the browser preview tests ([PR #247](https://github.com/Ziyadin23/ScreenCompanion/pull/247)). This page is shorter, and the superseded plans are archived ([PR #246](https://github.com/Ziyadin23/ScreenCompanion/pull/246)).
- **2026-12-22** — Setup, Settings and the answer panel use more Astryx components and motion ([PR #239](https://github.com/Ziyadin23/ScreenCompanion/pull/239)). Setup recovery, Settings Save errors and the Linux capture check are stricter ([PR #241](https://github.com/Ziyadin23/ScreenCompanion/pull/241)).
- **2026-12-10** — Setup stays usable after a shortcut failure ([PR #237](https://github.com/Ziyadin23/ScreenCompanion/pull/237)). Save keeps the global shortcuts registered ([PR #236](https://github.com/Ziyadin23/ScreenCompanion/pull/236)). Windows failures keep their specific messages ([PR #238](https://github.com/Ziyadin23/ScreenCompanion/pull/238)). Linux capture reads the current main frame ([PR #240](https://github.com/Ziyadin23/ScreenCompanion/pull/240)).
- **2026-12-07** — The panel size and position rules moved into one module ([PR #231](https://github.com/Ziyadin23/ScreenCompanion/pull/231)). The README shows the download count ([PR #234](https://github.com/Ziyadin23/ScreenCompanion/pull/234)).
- **2026-12-03** — Plain Markdown plans replaced OpenSpec ([PR #220](https://github.com/Ziyadin23/ScreenCompanion/pull/220)), and the unused LangGraph workflow was removed ([PR #218](https://github.com/Ziyadin23/ScreenCompanion/pull/218)).

## Status meanings

- **Planned** — agreed or proposed work without an implementation.
- **In development** — work with visible changes and an owner.
- **Needs investigation** — a failure or conflicting record without an explanation.
- **Needs verification** — merged or built work that lacks a named test result.
- **Done** — work with evidence for its stated scope.

Source, merge, platform checks and publication are separate facts. One does not prove another.

## Keep this page current

Update the affected row and the snapshot date when a plan, candidate or release changes. Check Git and GitHub first. Keep the last five completion entries. Move details to the issue, the plan or [verification](VERIFICATION.md). Keep private records in the private workspace.
