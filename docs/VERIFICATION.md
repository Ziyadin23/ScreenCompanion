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

Three open Windows checks have a procedure for the current candidate: [recorders](#recorder-procedure), [two monitors with different scales](#physical-windows-mixed-dpi-qualification) and [a clean Windows 11 machine](#clean-windows-11-machine).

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

### Linux startup time (2027-01-02)

[Issue #178](https://github.com/Ziyadin23/ScreenCompanion/issues/178) asks how long
a user waits for SC. These results are measurements on one computer. They are not limits
that a release must meet. [Method and command](../tests/README.md#linux-startup-timing)

| Item | Value |
| --- | --- |
| Build | Source `83aac62`, 0.5.0-beta.25, Electron 45.8.2, unpacked application directory from electron-builder (286 MiB) |
| System | Fedora 44, kernel 7.3.4-200.fc44.x86_64, Hyprland 0.57.2 in headless KWin 6.8.3, one virtual 1280 × 900 display at 60 Hz |
| Computer | AMD Ryzen 7 5800H laptop on mains power, 15 GiB of memory, NVMe SSD with compressed Btrfs |
| Profile | Settings saved through Setup with a synthetic key, GNOME Keyring unlocked, no network |

**Ready** is the `READY` entry in `diagnostics.log`. At this point SC has opened
the saved settings and accepts a request. **Visible content** is the first
captured frame that shows the panel text. After setup, each launch on Linux shows
Question, so the launch is also the first request to show the panel. Windows starts
hidden after setup. For a separate show request, the test hid the panel and then
started SC again with `--action=visibility`, as a keyboard binding does.
There was no saved answer, so the panel showed Question. No model request occurred.

The main results use only the integrated AMD GPU. Each row has 20 samples from two
batches. No sample failed. The one-minute system load was 0.57 to 1.01 on 16 threads.

| Milliseconds | Median | Minimum | Maximum | Interquartile range |
| --- | ---: | ---: | ---: | ---: |
| Cold launch to ready | 567 | 559 | 580 | 7 |
| Cold launch to visible content | 617 | 599 | 637 | 11 |
| Warm launch to ready | 399 | 393 | 411 | 7 |
| Warm launch to visible content | 451 | 438 | 472 | 9 |
| Show request to visible content, after a warm launch | 320 | 301 | 335 | 6 |
| Show request to visible content, after a cold launch | 326 | 299 | 340 | 8 |

In a cold launch, none of SC's own files were in the page cache. System libraries
and the keyring service stayed in memory. SC was already running before each show
request, so its files were in memory again. Most of the extra time of a cold launch
passes early: SC wrote its first log entry after 414 ms in a cold launch and after
274 ms in a warm one. The later steps took only about 28 ms longer.

A scratch copy of the application archive with time marks gave these medians from
eight warm launches with one GPU:

| Part of a warm launch | Milliseconds |
| --- | ---: |
| Process and Electron start, before SC's first line | 133 |
| Load `electron-updater` | 39 |
| Load `zod` | 31 |
| Load SC's own main-process code | 13 |
| Electron toolkit and display start, until the app is ready | 56 |
| Instance lock, window and tray | 29 |
| Renderer load | 84 |
| Read and decrypt the saved settings | 15 |

After that, the window appeared in about 11 ms and its first content about 38 ms later.
The first frame of a launch was an empty window.

Findings:

- **The renderer bundle is not the largest part.** In two Chromium traces of warm launches, the 2.58 MB
  entry script used about 35 ms to parse and compile and 13 ms to run. The 432 KB
  stylesheet used about 7 ms to parse.
- **Most of a show request is the start of a second SC.** In eight requests, the second
  process used 272 of 302 ms before it asked for the instance lock. About 83 ms of that
  loads `electron-updater`, `zod` and SC's own code. The running SC then
  needed about 30 ms to show the window. In a scratch copy that asked for the lock before
  it loaded other modules, the window appeared in 139 to 160 ms. That copy had no other checks.
- **A second GPU can add much more time.** This laptop also has an NVIDIA GPU with the
  nouveau driver. Chromium opens that GPU during each start, also for a show request,
  although SC draws with the AMD GPU. Linux turns the NVIDIA GPU off after about five
  seconds without use, and the next start waits for it before SC's first line runs.
- **Linux loads `electron-updater` but does not use it.** SC gives the updater a client
  only on Windows.

| Both GPUs visible to SC, warm files | Samples | Ready | Window after launch | Window after show request |
| --- | ---: | ---: | ---: | ---: |
| NVIDIA GPU on | 20 | 682 | 692 | 580 |
| NVIDIA GPU off at the start | 15 launches, 16 show requests | 2,324 | 2,334 | 2,222 |

These are medians in milliseconds. Each interquartile range was 22 ms or less. A scratch
script made this table, because the compositors had to use only the AMD GPU while SC saw
both. The script in the repository cannot repeat it. Two batches stopped at their time
limit after 8 of 10 samples. Two batches that overlapped are not in the table.
In four launches with the scratch script, Chromium's `--render-node-override` switch
selected the AMD GPU. SC was then ready in 347 to 351 ms, and the NVIDIA GPU stayed off.
This shows the cause. It is not a tested fix. An independent review repeated the main
results within 1 % and the two-GPU results with four launches each.

Not measured: Windows, an installed RPM, KDE Plasma, a physical monitor, the user's own
desktop session, the first launch after a computer start, and a panel with a long answer.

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
| Current candidate / new standard Windows 11 account | **Not tested.** | A new SC profile in an old account is not a new Windows account. |
| Current candidate / clean Windows 11 x64 machine without developer tools | **Not tested.** No clean environment is recorded as ready. | Use the [clean-machine procedure](#clean-windows-11-machine). A new account on the development VM, or a PATH without developer tools, does not meet this condition. |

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

### Clean Windows 11 machine

[Issue #39](https://github.com/Ziyadin23/ScreenCompanion/issues/39) owns this check.
No SC version has a complete result. The partial checks of beta.6 do not count for the
current candidate. The [archived plan](plans/archive/2027-01-01-verify-windows-clean-environment/tasks.md)
keeps the earlier tasks.

No clean environment is recorded as ready. This record does not give the present state
of the environment that was prepared for beta.6. **Get the maintainer's approval before
you create a new one.** The approval from 2026-11-07 was for the earlier environment.

Prepare the machine:

1. Install Windows 11 x64 from official Microsoft media on a new disk. Do not clone
   the development VM or use one of its snapshots. Do not remove tools from it to
   make it look clean.
2. Create two new standard accounts, one for the installer and one for the portable
   EXE. Both editions use the same settings folder, so one account cannot show two
   first starts. Use the administrator account only to set up Windows.
3. Record these facts before the first SC start:
   - Windows edition, version, build and architecture, and the installation date.
   - For each account: new or old, standard or administrator, and whether the
     session runs without elevation.
   - Developer tools and runtimes: Node.js and npm, .NET SDK and runtimes, Visual
     Studio or C++ Build Tools, Windows SDK, and Visual C++ redistributables. The
     machine must have no separately installed developer tools. List everything else
     that was added, such as VM guest tools, with its version.
   - The state of Smart App Control: on, evaluation or off.
   - No SC installation, shortcut or process, and no `%LOCALAPPDATA%\SC` or
     `%LOCALAPPDATA%\ScreenCompanion` folder.
4. Shut Windows down and save a clean snapshot, or a disk image for a physical PC. Do this
   before you copy any SC file.

Run the checks:

1. Copy the installer, the portable EXE and the portable ZIP of the current candidate.
   Compare each SHA-256 with the value recorded for that candidate.
2. Disconnect the network and keep it disconnected. Use a synthetic API key. Do not
   send a question or capture the screen. This run makes no provider calls.
3. Observe with Windows itself, for example with the built-in PowerShell. Do not install
   Node.js, .NET or a test runner. For a VM, follow the
   [verification rules](../CODING_STANDARDS.md#verification).
4. Do each row below for both editions. Use the matching account.

| Check | Installer | Portable |
| --- | --- | --- |
| Install | `SC-Setup-v<version>.exe` finishes without an administrator prompt or another runtime. The Desktop and Start menu shortcuts open the installed version. | The ZIP contains the portable EXE and `README.txt`. The EXE has the same SHA-256 as the separate file. |
| First start | SC starts when the installer finishes, and Setup opens with an empty API key field. Select **Cancel**. Then start SC once from the Desktop shortcut and once from the Start menu. Setup opens each time. Select **Cancel** each time. There is no missing-runtime or native-bridge error. | Start the EXE from the extracted ZIP. Setup opens with an empty API key field. There is no missing-runtime or native-bridge error. |
| Setup | **Try an example** and **Back to setup** work. **Cancel** closes SC, and the next start opens Setup again. Then enter the synthetic key and select **Save**. The shortcut help appears. | Same |
| Settings Save | Change one value in **Panel** and one in **Answer & shortcuts**. **Save** returns to the answer and applies both. | Same |
| Settings Back | Change the same values again. **Back** returns to the answer and discards the new changes. | Same |
| Exit and restart | Exit SC. No SC process remains. `%LOCALAPPDATA%\SC\sc.user.key` exists and does not contain the synthetic key as readable text. Record the file's SHA-256 and start SC again. It starts hidden and does not open Setup. Press Ctrl+I. Settings shows the saved values, and the SHA-256 is the same. | Same. The portable launcher process also ends. |
| No requests | `%LOCALAPPDATA%\SC\diagnostics.log` has no entry of kind `pipeline` or `pipeline_usage`. | Same |
| Remove | The uninstaller removes the application and its shortcuts. It keeps `%LOCALAPPDATA%\SC`. | Delete the extracted files. |

The installed edition looks for updates when it starts. Without a network this check
fails. That is expected. The EXE files are not signed. Record each SmartScreen or Smart
App Control message separately from an SC failure. If Smart App Control blocks SC, stop
the run and mark the remaining checks as not done. Do not turn Windows protection off to
get a pass.

Finish the run:

1. In each account, after the last exit, open a separate PowerShell session. Check that no
   SC process runs and that no key or mouse button is held. List the files in
   `%LOCALAPPDATA%\SC`. Do this before you restore the snapshot.
2. Record every attempt, including failures, with the SC version, file hashes, exit codes
   and the facts from the preparation list. Mark each check that you did not do.
3. Move the evidence to the private workspace. Keep machine names, accounts and paths
   out of this repository.
4. Restore the clean snapshot and leave the machine off. Keep it for the next candidate.
   Never save a clean snapshot that contains SC, a key or test results. After a Windows
   update, save a new clean snapshot and record the new build.

A pass covers installation, first start, Setup and Settings on that machine. It does not
cover answer quality, recorders, mixed-DPI displays or a vault from another account.

### Physical Windows mixed-DPI qualification

[Issue #12](https://github.com/Ziyadin23/ScreenCompanion/issues/12) owns this check.
No SC version has a result from two physical monitors with different scales. On
2026-11-05 the maintainer confirmed that no such Windows setup was available. The
[archived plan](plans/archive/2027-01-01-verify-windows-mixed-dpi/tasks.md) keeps the
earlier tasks.

Results from one monitor, virtual displays, remote sessions or tests with simulated
scales do not count as proof. They show neither mixed-DPI support nor a mixed-DPI defect.

The steps follow the panel geometry from
[PR #231](https://github.com/Ziyadin23/ScreenCompanion/pull/231) and the interface from
[PR #239](https://github.com/Ziyadin23/ScreenCompanion/pull/239). If that code changes,
check the steps again. SC sizes in this procedure are logical pixels. Multiply them by
the display scale to get physical pixels.

1. **Candidate.** Close other SC instances with the owner's agreement. Record the hashes of
   the existing SC settings and panel-size files. Do this before you run the installer,
   because the installer starts SC in the normal profile when it finishes. Exit that
   instance before step 2. Use the installer or the portable EXE of the current candidate.
   If SC is already installed, use the portable EXE, because the installer replaces the
   installed copy. Compare its SHA-256 with the value recorded for that candidate. Record the SC version,
   the source commit, the edition, the Windows edition and build, and the SHA-256 of the
   running `SC.exe`. The installed `SC.exe` and its installer have different hashes. Do
   not change to another build during the run.
2. **Profile.** Start SC with `LOCALAPPDATA` and `--user-data-dir` set to new empty
   folders. Save a synthetic key in Setup. Setup and Save make no model request. Do not
   send a question or capture the screen.
   `--capture-test-only` also opens a key-free panel, but it skips Setup and does not save
   the panel size.
3. **Displays.** At the physical console, use at least two connected monitors in extended
   mode with different scales. Name them A and B. Record the resolution, scale,
   orientation, desktop bounds, work area and position of each one, and which one is
   primary. State whether each measurement is in physical or logical pixels. Keep monitor
   identifiers and raw output private.
4. **Placement.** Do these checks before you resize the panel:
   - Setup opens in the center of the primary display. The panel starts near the lower
     right corner of the primary display. SC saves the panel size, not its position.
     Make the other display primary and start SC with another empty profile to check
     Setup there.
   - SC saves only a size that you set by hand
     ([panel requirement](specs/desktop-panel/spec.md#requirement-usable-panel-geometry-and-states)).
     Before you move the panel to the other display for the first time, check that
     `SC\window-size.json` in the test profile does not exist. Check again after the move.
     A move must not create it.
   - Settings opens in the center of the display that holds the panel. **Back** and
     **Save** return the panel to its earlier position. Repeat with the panel on A and B.
     Also move Settings to the other display with Alt-drag, then select **Back**. The panel
     returns to its position on the first display.
   - Hide and show the panel on each display. It returns to the same position.
   - On each display, all controls are visible and inside the window: the service list in
     Setup, the five Settings pages with their sliders, segmented buttons and advanced
     sections, the six panel buttons, and both send buttons and the help line in Question.
     The Setup and Settings controls work. Use **Question**, **Copy answer**, **Settings**
     and **Hide**. Do not select **Capture screen** or a send button in this profile.
   - Check **Capture screen** and both send buttons after step 9. Exit SC and start it with
     `--capture-test-only` and the same test folders. On each display, open Question and
     select **Capture screen**. Then type synthetic text and select each send button. SC
     clears the field after each send, so type the text again. Each button shows an error
     and makes no request.
5. **Move and resize on each display.** Alt-drag Answer and Question inside the work area.
   Then make each panel larger and smaller from the left, right, top, bottom, top-left,
   top-right, bottom-left and bottom-right. Check that:
   - The edge follows the pointer and the opposite edge does not move.
   - Answer stops at 180 × 80 and Question at 180 × 128.
   - The edge stops at the border of the work area.
   - Text and controls fit. Panels narrower than 200 do not show **Copy answer**. Question
     panels up to 160 high do not show the earlier answer.
   - The drag ends when you release the button.
6. **Move across the border.** Alt-drag each panel from A to B and from B to A over every
   connected border. Stop once while the panel is on both displays, then release it on
   the other display. Look for jumps, a wrong pointer offset, clipped content, a
   position outside the displays or a drag that does not end. Record the panel size
   before and after the move. Compare `SC\window-size.json` in the test profile before
   and after a move without a resize. The move must not change the file. In the code, a
   scale change during the drag can count as a manual resize, and SC then saves a size.
   Record that as a failure, even if the panel looks correct.
7. **Wheel border in Question.** SC scrolls the answer when the wheel turns above the
   question field. It measures that border with the display scale.
   - Use the shortcut help from Setup as the answer. It is gone after a restart. Question
     shows the capture-test text only in a `--capture-test-only` run.
   - Start on the display with the lower scale. From the higher scale, the answer can stop
     scrolling after the move. Resize Question until the answer scrolls. Make it high
     enough to stay above 160 on the other display too, because a move can keep the size
     in physical pixels.
   - Scroll to the middle of the answer. Without a click, put the pointer on the last
     visible answer line and turn the wheel one notch. The first visible line changes.
   - Put the pointer just inside the top of the question field and turn the wheel one
     notch back. The first visible line stays the same.
   - Move the panel to the other display and repeat both wheel checks immediately. Then
     move it back and repeat them. Until the checks are done, do not resize or hide the
     panel or open Settings. Those actions can measure the border again and hide a defect.
   - Record the scale, the pointer position in physical pixels and the first visible line
     before and after each notch.
8. **Resize after each move.** Repeat all eight resize directions on the other display. Then
   start a resize while the panel is on both displays. SC uses the work area of the
   display that holds most of the panel when the drag starts. The dragged edge stops at the
   border of that work area. If the edge is outside that work area when the drag starts, it
   moves to the border when the pointer moves. Record where the edge stops.
   Open Settings and go back, hide and show the panel, and check that it still moves
   and resizes.
9. **Restart.** Resize the panel on A and exit SC. Start SC with the same profile. Repeat on
   B. `window-size.json` holds the size in physical pixels. After the restart, press Ctrl+/ to
   show the panel. It opens on the primary display with that physical size, within rounding
   and the panel limits.
10. **Record and restore.** Record one result for each panel, display, edge and direction of
    movement. For a failure, record the steps, the expected result and the measured
    bounds. Mark each check that you did not do. Exit SC and check that no SC process or
    held button remains. Compare the hashes from step 1 and restore the display settings.
    Keep raw evidence in the private workspace.

Publish the candidate, display layout, scales, completed checks, failures and limits. A pass
covers only that layout. Keep failed and partial attempts. If a run shows a defect in SC,
open an issue for it. The fix needs a regression test, a new version and a new
[local beta handoff](PUBLISHING.md#local-beta-handoff).

## Capture-exclusion checks

The beta requests Windows capture protection for its windows and owned popups,
and reports `Excluded`, `ContentHidden` or `Failed`. Affinity assertions and
native compilation do not establish actual exclusion from a saved recording or
received stream. The visible tray icon remains part of the Windows taskbar.

On Windows 11, SC requests omission from supported capture paths. If omission
fails, the bridge also attempts content hiding and reports the resulting status.
Actual output still depends on the recorder. The retained implementation also
requests omission on Windows 10 version 2004 and later, and blanked window content
on earlier Windows 10 builds (where the window itself may remain visible). Those
fallback details are implementation history, not current deployment guidance or
a Windows 10 support claim.

### Recorder results

Each run used Windows 11 and a whole-monitor recording. Edge runs saved a VP8 video at
1920 × 1080. *Omitted* means that the SC window was visible on the local display and the
recording showed the desktop behind it.

| Beta | Recorder and method | Environment | SC windows covered | Result | Record |
| --- | --- | --- | --- | --- | --- |
| beta.3 | Edge 156, saved video | Windows 11 | Settings → Updates | Omitted | [Beta.3](history/typescript-rewrite.md#local-050-beta3-installer-2026-10-24) |
| beta.4 | Edge 156, saved video and a stream received on the same VM | Windows 11 VM | Answer, Question, Settings, color picker, capture test, Setup | Omitted in both outputs | [Beta.4](history/verification-0.5-beta-archive.md#beta4-final-packaged-and-recorder-checks-2026-10-26) |
| beta.4 | OBS 32.2.2 Display Capture (Windows Graphics Capture), saved MP4 | Same VM | Same six windows | Omitted in the saved video. The automated run ended incomplete, exit 1. | [Beta.4](history/verification-0.5-beta-archive.md#beta4-final-packaged-and-recorder-checks-2026-10-26) |
| beta.6 | Edge 156, saved video and a stream received on the same VM | Build 26200 VM | Answer, Question, Settings, color picker, capture test | **Incomplete.** Two runs stopped after 11 of 24 phases. The windows were omitted in the received frames of both runs and in the saved frames of the first run. The received frames of the first run failed the time check. The saved frames of the second run have no recorded inspection. | [Beta.6](history/verification-0.5-beta-archive.md#recorder-continuation-partial-evidence-qualification-incomplete) |
| beta.8 | Edge 157, saved video | Build 26200 | Answer, Question, Settings with an open list, color picker, capture test, Setup | Omitted | [Beta.8](history/verification-0.5-beta-archive.md#interface-beta8-verification-2026-11-12) |
| beta.9 | Edge 157, saved video | Build 26200 | Same as beta.8 | Omitted | [Beta.9](history/verification-0.5-beta-archive.md#sc-icon-integration-2026-11-12) |
| beta.13 | Edge 157, saved video | Build 26200 | Same as beta.8, and an open service list | Omitted | [Beta.13](history/verification-0.5-beta-archive.md#astryx-beta13-windows-continuation-2026-11-19) |
| beta.15 | Edge 157, saved video | Build 26200 | Same as beta.8, and Setup with an open list and with an empty-key message | Omitted | [Beta.15](history/verification-0.5-beta-archive.md#beta15-windows-first-run-setup-2026-11-20) |
| beta.16 | Edge, version not recorded, saved video | Windows 11 x64 VM | Setup, Answer, Settings | Omitted | [Beta.16](history/verification-0.5-beta-archive.md#beta16-windows-qualification-2026-11-22) |
| beta.17 | Edge 158, saved video | Windows 11 x64, 100% scale (96 DPI) | Answer, Question and Settings, with native resizes and a restart | Omitted | [Beta.17](history/verification-0.5-beta-archive.md#beta17-windows-panel-sizing-2026-11-24) |

[Beta.5](history/verification-0.5-beta-archive.md#beta5-implementation-and-verification) and the
beta.6 attempts in the [linked section](history/verification-0.5-beta-archive.md#beta6-extraction-guidance),
including OBS, stopped before they could check a visible SC window. The linked records keep
all failed attempts.

These results do not cover:

- Any SC version for Windows after beta.17. That includes the current candidate.
  [PR #239](https://github.com/Ziyadin23/ScreenCompanion/pull/239) changed Setup, Settings,
  Answer and Question after the last recording.
- OBS after beta.4, and any other recorder, such as Chrome or Discord.
- A received live stream after beta.4. Beta.6 has only the incomplete result above. Every
  receiver ran on the same VM, never on a second device.
- Real proctoring software or a second computer.
- Other display scales. Only beta.17 recorded its scale, which was 100%.
- The normal window order in beta.6, beta.8, beta.9, beta.13 and beta.15. Those test programs
  raised SC above other windows. The other records do not state the order.

Historical C# recorder results keep their original scope. Capture exclusion remains best effort.

### Recorder procedure

[Issue #7](https://github.com/Ziyadin23/ScreenCompanion/issues/7) owns this check. Use the
current candidate. The next one is beta.26
([issue #245](https://github.com/Ziyadin23/ScreenCompanion/issues/245)).

1. Record the SC version, file name and SHA-256, the edition, the Windows edition and build,
   the display resolution and scale, and the recorder name, version and capture method.
2. Close other SC instances. Start the production EXE with `LOCALAPPDATA` and
   `--user-data-dir` set to new empty folders. Add `--capture-test-only` for a key-free
   panel. Leave that option out for Setup. Use a synthetic key and synthetic text. Make no
   provider calls.
3. Put a synthetic page behind SC that fills the display and shows a changing marker.
   Record or share the **entire monitor**. A browser-tab recording does not count.
4. Record the page without SC first. If the page is not in the recording, stop. A black or
   empty recording proves nothing.
5. Show each item in the list below. Change the marker for each one. Confirm on the real or
   VM display that the SC window is visible. Do not use a screenshot from inside Windows
   for this, because it can leave SC out too.
6. Open the saved video. For a live share, look at the received stream on a second device.
   At the same marker, the page must be visible where the SC window was.
7. If the test program raises SC above other windows, say so in the result. Also do one pass
   with the normal window order. Record the number of checked items and the exit status.
8. Remove the test profile and check that no test process remains. Keep recordings in the
   private workspace.

Show these items:

- **Capture test:** the panel and the Windows protection status that it shows.
- **Answer:** the text, the panel buttons, a button tooltip and the "Answer copied" message.
  In the key-free panel, open Question and press Esc to get an answer that you can copy.
- **Answer without text:** the shortcut key caps. Restart SC with a saved synthetic profile
  and press Ctrl+/.
- **Answer with an error:** the message and **Copy diagnostic details**. In the key-free
  panel, send any text. SC shows an error and makes no request.
- **Question:** the field, both send buttons and the help line.
- **Setup:** the form, the open service list, the **Show API key** switch, the empty-key
  message and the offline example.
- **Settings:** all five pages, with the sliders, the segmented buttons, the open advanced
  sections, the answer preview and one open list.
- **Color picker:** **Settings → Panel → Advanced appearance**, then a color button. This is a
  separate Windows dialog.
- **Changes:** a panel resize, hide and show, and a restart.

The busy line and "Working…" need a running request. Use a local synthetic provider or mark
them as not tested.

Repeat Edge and OBS first, because they have earlier results to compare. Add one row to the
[results table](#recorder-results) for each beta and recorder. Keep failed attempts. A result
for one recorder or method does not prove another one.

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
