# Verification and limitations

This reference tracks the current candidate, latest published releases, platform support and open verification gates.
Detailed records for earlier 0.5.0 betas (`beta.2` through `beta.22`, including Hyprland beta.19–beta.22 logs) are preserved verbatim in the [Historical 0.5.0 beta verification archive](history/verification-0.5-beta-archive.md).

The latest public Windows prerelease is [SC v0.5.0-beta.16](releases/v0.5.0-beta.16.md).
The public Fedora beta.23 RPM and all three accompanying files matched their recorded sizes and SHA-256 digests when downloaded anonymously. The Windows updater shipped in betas .4, .6 and .16 still selected the beta.16 metadata from the published feed. [Fedora release](releases/fedora-v0.5.0-beta.23.md)
The previous C# application remains the [v0.4.14 stable release](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.4.14).
Earlier Windows prereleases have their own [beta.6](releases/v0.5.0-beta.6.md) and [beta.4 release notes](releases/v0.5.0-beta.4.md).

[Commands and fixtures](../tests/README.md) describe the current suites. Earlier rewrite notes and test-run logs live in [rewrite history](history/typescript-rewrite.md) and [test-run history](history/test-runs.md). Private lab identifiers, recordings and local state stay outside this repository.

## Current candidate and open gates

Beta.24 adds the offline Setup example and validates extracted option text before answering. Both features use the same desktop source on Fedora and Windows. [Beta.24 checks](#beta24-local-handoff)

Beta.23 added KDE Plasma support on Fedora 44 Wayland and passed both Fedora and Windows local package checks. [KDE Plasma beta.23](#kde-plasma-beta23) · [Beta.23 local handoff](#beta23-local-handoff)

Earlier local and published 0.5.0 betas retain their own source commits, environment limits and hashes in the [Historical 0.5.0 beta verification archive](history/verification-0.5-beta-archive.md). [Project status](STATUS.md) links current issues and task owners.

| Area | Recorded result | Remaining boundary |
| --- | --- | --- |
| Local beta.24 (Fedora and Windows) | Combined Fedora verification passed 1,761 tests in 41 files. Installed Fedora Plasma and Windows 11 packages passed offline Setup example and malformed-option extraction stops. All five local handoff files matched. [Beta.24 local handoff](#beta24-local-handoff) | Local candidate; not yet published on GitHub. Broader Windows recorder, fresh-machine, mixed-DPI and live-model gates remain separate. |
| Fedora KDE Plasma (beta.23) | The installed beta.23 RPM passed wallet setup and recovery, capture and cancellation on two virtual displays, shortcut activation and panel-size persistence. [KDE Plasma results](#kde-plasma-beta23) | The displays ran in an isolated KWin session. |
| Fedora Hyprland (beta.19–beta.22) | The beta.19 and beta.20 RPMs passed installed capture, keyring, shortcut and upgrade checks. Beta.22 added installed clipboard checks. [Port checkpoint](history/verification-0.5-beta-archive.md#beta20-shortcut-help-candidate-2026-11-27) · [Clipboard results](history/verification-0.5-beta-archive.md#diagnostic-copy-in-beta22-2026-11-28) | [Task 2.1](plans/linux-platform-support/tasks.md#21-installed-capture-checkpoint-2026-11-25) remains open for capture with two physical monitors. |
| Published Windows beta.16 | Passed 54 native checks, nine vault cases, 38 UI cases plus two delayed Settings cases, package size optimization (-108.4 MiB unpacked), installed/portable startup, Edge VP8 recording and the public beta.6 → beta.16 update. [Beta.16 qualification](history/verification-0.5-beta-archive.md#beta16-windows-qualification-2026-11-22) · [Public update](history/verification-0.5-beta-archive.md#public-windows-update-from-beta6-to-beta16-2026-11-24) | Fresh Windows 11 account, clean machine without developer tools, physical mixed-DPI displays, other recorders and live answer quality remain open. |
| Windows first-run setup (beta.15–beta.16) | Beta.16 passed the full Windows UI run, package inventory and Aquatic contrast check (16.29:1 active service outline). [Beta.15 setup results](history/verification-0.5-beta-archive.md#beta15-windows-first-run-setup-2026-11-20) · [24 November observation](https://github.com/Ziyadin23/ScreenCompanion/issues/91#issuecomment-7125768888) | The contrast measurement covers the Windows 11 Aquatic theme. |
| Pipeline beta.10 | Host 1,226/33, Windows native 54/vault 9/143 and isolated synthetic Linux checks passed. [Pipeline evidence](history/verification-0.5-beta-archive.md#pipeline-beta10-verification-2026-11-14) | Candidate-specific beta.10 checks remain tracked in [issue #57](https://github.com/Ziyadin23/ScreenCompanion/issues/57); no live-model quality result is claimed. |
| SC icon (beta.9 / refresh) | Original beta.9 passed Windows native/vault/UI checks and local delivery. [Beta.9 evidence](history/verification-0.5-beta-archive.md#sc-icon-integration-2026-11-12) · [Source refresh](history/verification-0.5-beta-archive.md#sc-icon-source-refresh-2026-11-20) | The remaining refresh checks are in [issue #52](https://github.com/Ziyadin23/ScreenCompanion/issues/52). [Archived plan](plans/archive/2027-01-01-refresh-sc-icon-integration/tasks.md) |
| Published Windows beta.6 / beta.7 | Beta.6 passed [packaged activation](history/verification-0.5-beta-archive.md#packaged-beta6-activation-qualification-2026-11-05) and [public beta.4 → beta.6 update](history/verification-0.5-beta-archive.md#public-github-installed-update-2026-11-03). Beta.7 passed the [37-case Windows UI matrix](history/verification-0.5-beta-archive.md#windows-full-ui-matrix-2026-11-03). | Historical activation stall remains unexplained. Fresh-account, clean-machine, mixed-DPI, recorder and live-quality gates remain open. |

## Beta.24 local handoff

The application package inputs are commit `061d15b`. The combined Fedora
verification passed 1,761 tests in 41 files, with one Windows-only skip.
The synthetic lab passed 241 tests and the Chromium previews passed 23 checks.
An independent review caught a held Escape that could exit Setup immediately
after returning from the example. The regression failed before the fix and passed afterward.

| Installed Fedora 44 KDE Plasma check | Observed result |
| --- | --- |
| First-run Setup | A fresh offline profile displayed the fixed equation and **x = 4**. Back, Escape and held Escape returned to Setup with the selected service, unsaved key and keyboard focus. Restart opened fresh Setup. The test observed zero provider requests, zero capture requests and no saved vault. |
| Thorough with a screenshot | The KDE portal supplied a synthetic monitor image. Missing, null and numeric option text stopped after Locate and Extract. Each made zero answering or retry requests. A valid control reached Answer and displayed **A — 4**. PipeWire returned to its baseline after each capture. |
| RPM integration | DNF installed the x86-64 RPM, package and desktop entry verification passed, all seven desktop actions resolved, and DNF removed the package. |

During the full Fedora run, a Linux test fixture reported an unexpected CONNECT
client reset after the complete response had reached curl. The corrected fixture
passed 60 controlled shutdowns across three loopback cases. It still reports
premature read resets and unexpected write errors. [Linux test fix](https://github.com/Ziyadin23/ScreenCompanion/pull/192)

On Windows 11 x64, native verification passed 54 checks. Vault interoperability
passed nine cases and 143 C# checks. The Windows Setup and workflow suites
passed all nine cases. A broader panel-geometry run passed two cases before
it was stopped to run the affected workflows.

Both Windows packages opened key-free Setup. With the VM network disconnected,
the installed app showed the example, restored the draft and focus on Back or
Escape, and stayed in Setup when Escape repeated. Restart returned to first-run
Setup. Trying the example made zero capture or provider requests. Explicit Save
used Windows DPAPI. With synthetic capture and provider replies and the native
crop implementation, the installed Thorough pipeline stopped before Answer for
missing, null and numeric option text. Valid text and an empty caption with
visual evidence both reached Answer. The installer and uninstaller exited 0.

The Windows installer and portable EXE use product revision `061d15b`. The
README comes from `a38deac`, after publication of the Fedora beta.23 download.
The ZIP contains that README and the matching portable EXE. Rebuilding the ZIP
left the application archive, both executables, blockmap and update metadata
byte-identical. All five files in the local transfer folder matched the build
outputs. The EXE and README extracted from the transferred ZIP matched their
standalone copies.

| Local beta.24 file | Bytes | SHA-256 |
| --- | ---: | --- |
| `SC-Setup-v0.5.0-beta.24.exe` | 115,180,608 | `dd708d9bbbefc79fa948deb081f3f058bb882a4d59d06adf4d2bd47ce813c4a5` |
| `SC-v0.5.0-beta.24-README.txt` | 15,522 | `37fe4828c66d759ad731ef1c7244bcee87a19e0565c2cb66b8cc14c70a11e359` |
| `SC-v0.5.0-beta.24-x86_64.rpm` | 95,877,825 | `c47ee87deca29b69acffcc01b9f02d4026ffac8fdda174184559b78aacb5f59d` |
| `SC-v0.5.0-beta.24.exe` | 104,581,702 | `1be0c1e80dd7686965d07a300e9c980563dbce77d6a7e29d3e6845431336651c` |
| `SC-v0.5.0-beta.24.zip` | 104,306,033 | `7f138efdb542bd552b4f278c38f997b66e3e6e01933c449f7c462130f61e243f` |

## Linux port status

The current Fedora target includes KDE Plasma Wayland and Hyprland Wayland.
Plasma uses KWin, the KDE screen-sharing portal and the session wallet.
[Fedora setup](USER_GUIDE.md#linux-setup-and-controls) · [Hyprland beta.19–beta.22 logs](history/verification-0.5-beta-archive.md#hyprland-qualification-history)

### KDE Plasma beta.23

The installed Plasma checks use KWin and the KDE portal 6.8.3, KWallet 6.32
and an isolated session with two 1280 × 900 virtual displays. A local provider
fixture returns synthetic answers and records the selected image dimensions.

The final beta.23 product revision is `c2cdc53`. Type checking, lint, bundle
generation and 1,445 tests in 40 files passed on Fedora. One Windows-only test
was skipped. The Fedora x86-64 RPM is 95,891,401 bytes with SHA-256
`f64a20294f5a1b730856c720a92beff0384de40362ca007783366b1e257ff223`.

| Check | Observation |
| --- | --- |
| Screen sharing | On the final RPM, selecting either display in the KDE chooser returned its own blue or red test image. Both JPEGs were 1280 × 900. Cancelling a Ctrl+Enter request preserved the answer and unsent question. The provider received no extra request, and PipeWire released the video streams. |
| First setup and restart | On the final RPM, the first Save opened KDE's wallet creation dialog. KDE's Secret Service stored the encryption key, and SC wrote the encrypted settings to `sc.linux.key`. The same profile reopened after restart with byte-identical settings. An earlier beta.23 check also reopened an existing direct `kwallet6` vault. |
| Locked wallet | Declining the KDE unlock prompt produced `STARTUP-KEYRING`. Escape closed SC. After unlocking, SC opened the original profile and its encrypted settings matched byte for byte. |
| Panel and keyboard | On the final RPM, Enter sent the typed question, Settings Back restored the answer, and launching SC after Hide restored the draft and keyboard focus. A real KWin resize changed the panel from 420 × 140 to 444 × 164 logical pixels. The manually selected size survived Settings Back and a same-profile restart. |
| Plasma shortcut | In KDE Shortcuts, the test selected SC's installed desktop entry and assigned Ctrl+Alt+I to **Open Question**. Plasma saved the binding. Pressing those keys restored the running app and focused Question. |
| Fedora installation | DNF installed the local RPM using the KDE portal and KWallet. The isolated package database excluded the Hyprland portal and GNOME Keyring. Package verification and desktop entry validation passed. All seven actions resolved to the installed executable. Erasing the package removed the desktop entry and its launcher. |
| Fedora upgrade | DNF upgraded beta.22 to beta.23 in an isolated Fedora 44 install. SC reopened the existing GNOME Keyring profile with its saved synthetic key and 28-point text size. The encrypted settings and an unrelated file stayed byte-identical through upgrade and launch. |
| Recording visibility | The SC Capture test panel and its warning appeared in a saved 1280 × 900 recording of a KDE monitor through ScreenCast and PipeWire. The same recording showed the wallpaper before the panel opened and after it closed. |
| Shared appearance | In Chromium previews at 758 × 680, the Windows and Plasma variants of Answer and Question rendered identical pixels. Both exposed the same panel and send controls. Setup and Commands displayed instructions for their own operating system. |
| Windows startup | The matching installer and portable EXE each opened first-run Setup in a Windows 11 standard account with an empty key field. |
| Windows workflow | The packaged test restored the Question draft and keyboard focus after Hide and reopen. Settings Back discarded the appearance draft. Opening Settings left the temporary Question editor and cleared its unsent text. |

The KDE test covered chooser selection and pixel routing on two virtual
displays. The physical two-monitor test uses a separate Fedora/Hyprland
session. [Issue #14](https://github.com/Ziyadin23/ScreenCompanion/issues/14)

### Beta.23 local handoff

The RPM, Windows installer, portable EXE, portable ZIP and README from
`c2cdc53` matched their copies in the local handoff. The ZIP contains the
matching portable EXE and README.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `SC-Setup-v0.5.0-beta.23.exe` | 115,180,230 | `3f72f55d65eb2dab77234ec3ab93752caaed8eba5cf29d77ddce5e133e61bf18` |
| `SC-v0.5.0-beta.23-README.txt` | 14,706 | `9ce4c997286f2f0f75818f406417eb538c9671094307ccb52eceab68ec5b2939` |
| `SC-v0.5.0-beta.23-x86_64.rpm` | 95,891,401 | `f64a20294f5a1b730856c720a92beff0384de40362ca007783366b1e257ff223` |
| `SC-v0.5.0-beta.23.exe` | 104,587,364 | `25a22c025975b1a0473255cb2774f754fa0324160f81dc8f3b4f6a35be48419d` |
| `SC-v0.5.0-beta.23.zip` | 104,311,524 | `101ca329c1c31e12cda693baff0284de6aebaddf27ca95867e6f898305996083` |

## Platform support

SC targets **Windows 11 x64** and **Fedora 44 x86-64 on Wayland** with KDE
Plasma or Hyprland. The Windows target changed on **2026-11-07**. Earlier
Windows 10 results apply to the releases named in those results.

| Candidate / environment | Established evidence | Qualification boundary |
| --- | --- | --- |
| Local beta.23 / Fedora 44 KDE Plasma on Wayland | Installed RPM, first-run and locked wallet, monitor selection and cancellation, a custom shortcut, and panel-size restoration passed. [KDE Plasma results](#kde-plasma-beta23) | Two virtual 1280 × 900 displays and a synthetic provider in an isolated session. |
| Local beta.19–beta.22 / Fedora 44 Hyprland on Wayland | Installed capture, keyring recovery, bindings, RPM upgrades and clipboard checks passed on their named builds. [Hyprland results](history/verification-0.5-beta-archive.md#hyprland-qualification-history) · [Beta.22 clipboard results](history/verification-0.5-beta-archive.md#diagnostic-copy-in-beta22-2026-11-28) | Choosing between two physical monitors remains open in [issue #14](https://github.com/Ziyadin23/ScreenCompanion/issues/14). |
| Local beta.23 / Windows 11 x64 | Both packages opened Setup. The packaged workflow restored a hidden Question draft and its keyboard focus, and Back discarded unsaved Settings changes. [Windows observations](#kde-plasma-beta23) | One standard account. The cross-platform appearance comparison used Chromium previews of Answer and Question at 758 × 680. |
| Published beta.16 / standard account on one Windows 11 x64 development VM | Installer and portable first-run setup, 54 native checks, nine vault cases and 38 UI cases plus two additional Settings cases passed. One Edge whole-monitor VP8 recording omitted the tested windows. The public update from beta.6 passed. [Beta.16 qualification](history/verification-0.5-beta-archive.md#beta16-windows-qualification-2026-11-22) · [Installed update](history/verification-0.5-beta-archive.md#public-windows-update-from-beta6-to-beta16-2026-11-24) | A newly created account, a clean Windows machine without developer tools, physical mixed-DPI displays and other recorder paths still need qualification. |
| Published beta.6 / existing Windows 11 development VM | [Packaged startup and activation](history/verification-0.5-beta-archive.md#packaged-beta6-activation-qualification-2026-11-05), [public installed update](history/verification-0.5-beta-archive.md#public-github-installed-update-2026-11-03), and [split native/vault/UI checks](history/verification-0.5-beta-archive.md#beta6-extraction-guidance). | Existing account and developer tools; no fresh-account or clean-machine pass. Earlier failed attempts remain recorded. |
| Unpublished beta.7 / existing Windows 11 development VM | [Full native/vault/UI matrix](history/verification-0.5-beta-archive.md#windows-full-ui-matrix-2026-11-03). | Does not qualify beta.6 packages or a fresh environment. |
| Published beta.6 / fresh ordinary Windows 11 account | **Full qualification remains open.** | The installed and portable setup/settings matrix and independent postflight need completed, reconciled evidence. A synthetic app profile is not a fresh Windows account. |
| Published beta.6 / clean Windows 11 machine without separately installed developer tools | **Full qualification remains open; separate VM provisioning was authorized.** | Retain the existing clean-environment continuation and its OS/account/tool and candidate-hash baselines. A fresh account on the used development VM or a system-only PATH cannot satisfy this condition. |

[Follow-up #39](https://github.com/Ziyadin23/ScreenCompanion/issues/39) tracks this
remaining qualification. The [archived plan](plans/archive/2027-01-01-verify-windows-clean-environment/tasks.md)
keeps the earlier tasks; [its design](plans/archive/2027-01-01-verify-windows-clean-environment/design.md)
pins the unchanged beta.6 installer/portable hashes and required OS/account/tool
inventory and matrix. [Draft PR #40](https://github.com/Ziyadin23/ScreenCompanion/pull/40)
published the reviewed support-wording/provisioning checkpoint at `29722e0`.
A later retained private continuation records environment preparation and partial
installed-copy checks, beyond that published checkpoint. This documentation
refresh does not reverify those receipts or establish a complete installed and
portable qualification. Resume that existing continuation and reconcile its
evidence before changing the open acceptance claims. No new guest, account,
package or provider operation was performed for this refresh.

Mixed-DPI placement, foreign-account vault rejection, abandoned-mutex contention
with a retained competing handle and duplicate launches before native
initialization still need dedicated checks.

The [2026-11-05 native evidence map](../desktop/native/VERIFICATION.md#native-evidence-reconciliation-2026-11-05)
reconciles the former blanket resize/contention gates: all eight edges on answer
and input, saved dimensions and actual OS/Settings shortcut rollback have
single-monitor Windows 11 evidence. The [beta.7 full matrix](history/verification-0.5-beta-archive.md#windows-full-ui-matrix-2026-11-03)
passed on 2026-11-03; [beta.6's split UI attempts](history/verification-0.5-beta-archive.md#beta6-extraction-guidance)
and the [earlier visibility failure](history/verification-0.5-beta-archive.md#beta5-implementation-and-verification)
retain their original limits. Native harness counts alone do not establish UI
geometry or uncovered account/startup races. See [Linux port status](#linux-port-status)
for its separate runtime evidence and qualification gaps.

### Physical Windows mixed-DPI qualification

**2026-11-05 readiness:** [issue #12](https://github.com/Ziyadin23/ScreenCompanion/issues/12)
targets unchanged published Windows beta.6. The user confirmed that no physical
Windows setup is available. No physical layout/scales, placement, movement,
resize or monitor-transition result was collected. All three issue criteria
remain open in the issue. The earlier tasks are in the [archived plan](plans/archive/2027-01-01-verify-windows-mixed-dpi/tasks.md).
Earlier single-monitor resize checks and the beta.7 Windows UI matrix retain
their original scope; neither establishes mixed-DPI support or a mixed-DPI defect.

When hardware is available, use this procedure:

1. Match the downloaded beta.6 portable or installer SHA-256 to the published
   release artifact. Record the running application's version and executable
   SHA-256 separately; an installed executable has different bytes from its
   installer. Record installation provenance, Windows version/build and whether
   the run is installed or portable. Do not substitute a beta.7 build or rebuild
   beta.6 silently. Close other SC instances with the owner's agreement and use
   an isolated synthetic profile; preserve existing vault bytes before/after.
2. At the physical console, confirm at least two connected monitors in extended
   mode with different Windows scale settings. Assign public labels A/B and
   record each resolution, scale percentage, orientation, desktop bounds, work
   area, primary display and relative arrangement. Record geometry units
   explicitly: native physical pixels and application DIPs are different at
   non-100% scale. Keep machine/monitor identifiers and raw receipts private.
   A remote session or virtual display must not replace the physical topology.
3. Use `--capture-test-only` for the key-free panel. Use isolated synthetic
   settings/content for answer/input and Settings checks; setup/Save makes no
   model request. Submit no question and invoke no screenshot/provider workflow.
   Record initial placement, hide/restore and Settings open/Back on each monitor:
   surfaces and controls must remain visible, reachable and usable within the
   observed work area. Record the actual startup monitor without assuming saved
   position is a supported feature.
4. On each monitor, Alt-drag the answer and input panels within its work area.
   Grow and shrink each of left, right, top, bottom, top-left, top-right,
   bottom-left and bottom-right. Check pointer hit targets, intended edge motion,
   stationary opposite edges, minimum size, text/control fit and release of
   held drag/resize input. Record unexpected motion, clipping or inaccessible
   controls, with before/after geometry and scale.
5. Move each panel across every connected boundary in both directions, including
   pausing while it straddles the boundary and releasing on the destination.
   Check for jumps, off-screen placement, incorrect pointer offset, clipping or
   stuck drag state.
6. Check the wheel boundary on the input panel before resizing it or opening
   Settings. Use the key-free preview text and a panel small enough to scroll.
   Start with the answer partway down. Without clicking, move the pointer onto
   the last visible answer line immediately above the question field and turn
   the wheel one notch. Confirm that the first visible answer line changed.
   Move the pointer just inside the question field and turn the wheel one notch
   in the opposite direction. The first visible answer line should stay the
   same. Repeat immediately after moving the panel from A to B and again
   from B to A. Record the display scale, pointer position in physical pixels,
   and first visible answer line before and after each wheel input.
7. Repeat all eight resize handles after each transition and
   exercise resizing while the panel crosses the boundary. Open Settings and
   return on the destination, then hide/restore and verify the panel can still
   move/resize. Account for DPI scaling when interpreting physical dimensions.
8. Record one result per surface, monitor, edge/corner and transition direction.
   Include steps, expected/observed behavior and technical geometry for failures.
   Mark unperformed cases explicitly. Exit normally, verify owned processes and
   held input are cleared, compare original vault bytes, and restore any changed
   display configuration. Keep raw synthetic evidence in the private workspace.

Publish the exact candidate, topology, scales, completed cases, failures and
supported limits. A pass covers only that observed setup. Retain partial and
failed attempts; unavailable hardware remains an evidence gap. If a source defect
is demonstrated, update the plan before changing application bytes and follow
versioning, regression and local beta-handoff requirements.

## Capture-exclusion checks

The beta requests Windows capture protection for its windows and owned popups,
and reports `Excluded`, `ContentHidden` or `Failed`. Affinity assertions and
native compilation do not establish actual exclusion from a saved recording or
received stream. The visible tray icon remains part of the Windows taskbar.

For beta.16, one Edge whole-monitor VP8 recording at 1920 × 1080 omitted the
tested setup, answer and Settings windows. Other capture paths still need their
own output checks. [Beta.16 recording result](history/verification-0.5-beta-archive.md#beta16-windows-qualification-2026-11-22)

On Windows 11, SC requests omission from supported capture paths. If omission
fails, the bridge also attempts content hiding and reports the resulting status.
Actual output still depends on the recorder. The retained implementation also
requests omission on Windows 10 version 2004 and later, and blanked window content
on earlier Windows 10 builds (where the window itself may remain visible). Those
fallback details are implementation history, not current deployment guidance or
a Windows 10 support claim.

Run the production EXE with `--capture-test-only` for a key-free test panel. Keep
it visible locally, record/share the entire monitor using a named recorder or
receiver, then inspect the saved video or received stream on another device.
Also check answer/input, Settings and the owned color picker. Record the app,
Windows and recorder versions, capture method, counts, exit status where
applicable and observed limits. A browser-tab recording does not test whole-monitor
capture. Successful OBS output cannot establish a Discord or browser result.

For beta.3, **Settings → Updates** was visibly present locally and omitted from
one saved **Microsoft Edge 156.0.4314.42 whole-monitor getDisplayMedia / VP8 WebM**
recording on Windows 11. The track reported `displaySurface: monitor`, 1920×1080;
recorded frames while Settings was visible matched the underlying background
when hidden. This evidence covers that pane in that recorder path only. Other
surfaces and recorder paths were not verified by that beta.3 run. The later
[beta.4 Edge and OBS results](history/verification-0.5-beta-archive.md#beta4-final-packaged-and-recorder-checks-2026-10-26)
have their own scope and automation limits. Chrome, Discord, other machines and
real proctoring integration remain unverified. Historical C# recorder evidence
retains its original scope. Capture exclusion remains best effort.

## Live providers and model quality

All six provider adapters have mocked transport coverage. Native networking tests
use loopback HTTP; these and green CI do not establish provider-account access,
real answer accuracy, latency or cost. The TypeScript beta has no completed
representative live-provider quality campaign.

The historical C# v0.4.14 DeepSeek campaign used 16 requests. Six of seven initial
primary answers passed; an automatic Thorough diagram answer failed. A separate
fixed-region diagnostic passed without resolving that earlier failure. These
results retain their C# scope and do not establish TypeScript parity or guaranteed
answer accuracy. The full [historical evidence](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.4.14/docs/VERIFICATION.md)
remains available in the release tag.

## Release regression evidence

Historical C# suites, source-layout checks and live trials are archived in the
[v0.4.14 verification record](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.4.14/docs/VERIFICATION.md).
Their assertion counts and recorder results do not verify the new native bridge
or Electron surfaces. The application may become the primary source before all
stable-release gates pass; document those open gates until they are verified.
