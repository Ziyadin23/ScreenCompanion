# Desktop tests

## Quick start (any OS, no API key)

With Node.js 22.13 or later, run the portable test suite from the repository
root without an API key, native build tools, or a VM:

```sh
npm run setup
npm test
npm run verify
```

`npm --prefix desktop ...` works identically. Read the [verification standards](../CODING_STANDARDS.md#verification)
before regression runs. Use synthetic keys, temporary profiles and synthetic
questions; captured content and real credentials stay outside fixtures and output.

## Portable verification

The application and current suites live under `desktop/`. Run the commands in
the sections below from `desktop/` unless noted otherwise. Requires Node.js
22.13 or later:

```sh
npm ci
npm run verify
```

`verify` runs strict TypeScript checking, ESLint, Vitest and production bundle
generation. `npm test` runs just the portable suites: pipeline contracts/retries,
all six mocked provider adapters, network failures, injected platform/storage,
lifecycle and React workflows. Fake transports reject unexpected requests.
Injected crop fixtures do not establish real JPEG/monitor behavior.

Historical suite counts and failed attempts are preserved in [test-run history](../docs/history/test-runs.md#portable-suite-history). Current-candidate results and their limits are owned by [verification](../docs/VERIFICATION.md).

With the [Astryx preview](#electron-workflows-and-preview) running and Playwright
Chromium installed, run `node --test desktop/tests/preview/setup-menu-fit.test.mjs`
from the repository root. Set `SC_PREVIEW_PORT` if the preview uses a different
port. These checks exercise setup scroll padding and keyboard navigation while
the pointer rests on the service list.

## Windows native and legacy vault checks

Build tools: Windows x64, Visual Studio C++ Build Tools and the Windows SDK.
The .NET 10 SDK and Windows Desktop runtime are used only by the test-only C#
vault oracle; the application and package do not need .NET.

```powershell
npm run native:build
npm run test:windows
```

The native harness runs **54 checks** for real JPEG capture/crops, DPAPI,
loopback WinHTTP/proxy-interception/timeout/cancellation, activation, real OS
shortcut contention/rollback/reclamation and cleanup.
The following **9 interoperability cases** check C#/TypeScript SSK3 settings,
atomic migration, existing-vault priority and damaged-byte preservation, using
isolated temporary profiles, including model-specific pipeline preferences and
legacy-reader compatibility. The earlier eight-case suite reported **136 C#
fixture checks** and passed on Windows 11, exit 0. Current-candidate results
belong in the verification record. Nonfatal compiler warnings remain.

The [dated native evidence map](../desktop/native/VERIFICATION.md#native-evidence-reconciliation-2026-11-05)
separates native assertions from UI geometry and packaged-launch results. The
54-check harness does not exercise a foreign-account vault, an abandoned mutex
retained by a competing process, or a duplicate launch before native
initialization. Same-account damaged bytes and normal disposal/reacquisition
do not close those gates.

The [vault oracle](../desktop/tests/windows/interop/README.md) links fourteen frozen,
byte-identical source files from v0.4.14 under its own `legacy/` directory. Its
source manifest records the original release commit and SHA-256 digests. It does
not depend on a C# application project in the repository root. To run just these
nine cases after building the native bridge:

```powershell
npx vitest run --config vitest.windows.config.ts
```

Windows CI runs this vault suite separately from the interactive native/UI
checks. Portable success and native compilation do not substitute for real DPAPI.

Before `npm run package:win`, Windows CI builds the developer preview with
`npm exec -- vite build --config vite.preview.config.ts`. The package must pass its
ASAR check with the preview files still on disk. The portable suite also checks
the ASAR verifier with a production archive and two archives containing stray
output.

```sh
# Check the packaged renderer's script and stylesheet references from desktop/.
npx vitest run tests/packaging/windows-asar.test.ts
```

After `npm run package:win`, Windows CI runs `npm run package:zip`. That script
renders [`desktop/scripts/README-PORTABLE.txt`](../desktop/scripts/README-PORTABLE.txt)
for the version in `desktop/package.json`, writes the standalone
`SC-v<version>-README.txt`, and packages the versioned portable EXE with a
matching `README.txt` at the root of `SC-v<version>.zip`. Windows CI then checks
that the standalone `SC-v<version>-README.txt` matches the rendered template,
opens the ZIP, requires only the versioned portable EXE and `README.txt` at the
root, and compares their SHA-256 digests with the standalone EXE and rendered
README. CI and the release workflow use the same [ZIP validator](../.github/scripts/portable-zip.mjs).
It checks local names, flags and compression methods against the central directory.
It checks the CRC and both sizes in the local header or the data descriptor, then
checks the size and CRC of the decompressed bytes. Run
`../.github/scripts/verify-windows-zip.ps1` from `desktop/` with PowerShell 7 and Node 22.
The sibling `verify-windows-zip.test.ps1` script covers damaged local headers,
descriptors with and without signatures, and an archive produced by `Compress-Archive`.

The portable suite checks the sections, shortcuts and links in the rendered README.
[Portable README checks](../docs/PUBLISHING.md#portable-readme-checks)

## Electron workflows and preview

The local Astryx review surface runs the real renderer with an in-memory synthetic
bridge, independently of Electron:

```sh
npm --prefix desktop run preview:astryx
```

Open a preview for the desktop you want to check. In Settings, **Commands**
lists the Windows bindings or shows Linux shortcut help with copyable commands.
To record a Windows binding, open **Answer & shortcuts → Keyboard shortcuts**.

| Desktop | Settings | First-run setup |
| --- | --- | --- |
| Windows | [Windows Settings](http://127.0.0.1:43155/) | [Windows setup](http://127.0.0.1:43155/?surface=setup) |
| KDE Plasma | [Plasma Settings](http://127.0.0.1:43155/?platform=linux&desktop=plasma) | [Plasma setup](http://127.0.0.1:43155/?surface=setup&platform=linux&desktop=plasma) |
| Hyprland | [Hyprland Settings](http://127.0.0.1:43155/?platform=linux&desktop=hyprland) | [Hyprland setup](http://127.0.0.1:43155/?surface=setup&platform=linux&desktop=hyprland) |

Open the [downloaded Windows update example](http://127.0.0.1:43155/?update=downloaded)
to start in **Updates**. **Restart and install** simulates a restart in memory.
To see the unsaved Settings notice, change **Answer mode** in **Answer & shortcuts**,
then return to **Updates**. Reload to reset the example.

For a provider-specific Setup review, append `&provider=Groq` to a
`?surface=setup` link. Use one of the case-sensitive service IDs
`OpenAI`, `Groq`, `Gemini`, `Mistral`, `OpenRouter`, or `DeepSeek`.
A missing or unknown ID starts Setup with OpenAI. Reloading restores the
selection from the link and clears the API key field. Keep credentials out
of preview links.

Use synthetic input. The preview keeps its draft in memory. Reloading restores
the fixture. Screen capture, provider calls and installed updates require the
application.

| Panel | Local preview |
| --- | --- |
| Answer | [Open Answer](http://127.0.0.1:43155/?surface=answer) |
| Question | [Open Question with keyboard focus](http://127.0.0.1:43155/?surface=input) |

Run every browser preview suite with one command from the repository root:

```sh
npm run test:preview
```

It builds the production renderer and the preview, serves the preview on a free
port, runs the suites at the same time and prints one result for each. Any failed
suite gives a failing exit code. It needs Playwright Chromium and Google Chrome.
The `preview` job in [Desktop checks](../.github/workflows/desktop.yml) runs the
same command. Use the commands below to run one suite.

With the preview running, use these commands from the repository root to check
the setup service control at 320px in LTR and RTL and verify provider links,
keyboard selection, and reloads. Install the Playwright browser
once if needed.

```sh
npm --prefix desktop exec -- playwright install chromium
node --test desktop/tests/preview/setup-service.mjs
```

Set `SC_PREVIEW_PORT` if the preview is running on a different port. Stop the
server with Ctrl+C when finished.

With the preview running and Google Chrome installed, verify setup font scaling
from `desktop/`:

```sh
npx playwright test --config tests/preview/playwright.config.ts
```

The tests use isolated, key-free Chrome profiles. Set `SC_PREVIEW_PORT` to the
port passed to Vite if you run the preview on a different port.

From `desktop/`, run `npx playwright install chromium` once, then run
`npx playwright test --config playwright.preview.config.ts` for the compact setup,
panel and downloaded-update regressions. It starts the synthetic preview on port
43290 and uses isolated Chromium sessions.

```sh
# Check the panel links and keyboard focus from desktop/.
npx playwright test --config playwright.preview.config.ts panels.spec.ts
```

After `npm --prefix desktop run build`, run `node --test desktop/tests/preview/shortcut-recovery.test.mjs`
from the repository root. Headless Chromium loads the production renderer with
synthetic shortcut failure state in compact Windows panel sizes. The test
checks the recovery text, retained answer, Question and keyboard controls. It
measures complete answer lines at the default, 16-point, 18-point and 28-point
sizes. It checks keyboard scrolling and full native wheel steps in both
directions, including 28-point text in a 180 × 173 pixel Answer. At 180 × 121
with 28-point text, it checks half-notches after keyboard scrolling, mixed
signed deltas and proportional scrolling on the ordinary Answer panel. At
180 × 80 and 180 × 185 with 28-point text, it compares wheel deltas of ±1 and
±2 to a full notch and checks reversal at both scroll limits. At 420 × 300,
it checks that a successful keyboard retry shows the heading and its focus
outline, honors a user's focus change while the retry is pending, and keeps
Escape available. With a shortcut recovery message present, it also checks
that every line of a validation or read error is visible and that the affected
input or Retry button can receive keyboard focus and respond to a pointer.
At browser font sizes of 16 and 24 pixels, it checks the full Retry and
heading labels, keyboard access to longer messages, and the Save and Back controls.

After the same build, run `node --test desktop/tests/preview/settings-entry-focus.test.mjs`
to check keyboard focus during the Settings entry animation. The test holds the
animation at a fixed time, so its result does not depend on machine speed. It
checks that the whole focus ring stays visible when the animation ends, that the
animation does not replay when focus leaves the fields after it ends, and that
reduced motion removes it.

The compact theme extends the installed Neutral package. After editing its
source, run `npm --prefix desktop run theme:build` and retain the generated theme
artifacts together. The browser preview is excluded from Electron production
entry points; it cannot establish native, secure-storage or recorder evidence.

With the Astryx preview running, check wheel containment and keyboard navigation
in the setup service menu with headless Playwright Chromium. From `desktop/`:

```sh
npx playwright install chromium --only-shell
node --test tests/preview/setup-menu-wheel.test.mjs
```

Set `SC_PREVIEW_PORT` to the Vite port if it differs from 43155.

Run Windows GUI checks/previews only inside the Windows VM with its headless frontend:

```powershell
npm run test:ui
npm run preview:ui
```

Allow up to **two hours** for an outer job running the complete Windows UI
matrix. The 38 cases run serially: 22 panel/store cases allow 240 seconds each,
six native-preview cases allow 90 seconds each, and ten other cases use the
30-second default. Their combined case budgets are **102 minutes**, before
runner startup and cleanup. A 20-minute outer deadline previously interrupted
an otherwise passing beta.6 run after 31 cases; see the
[retained attempts](../docs/history/verification-0.5-beta-archive.md#beta6-extraction-guidance).
For a bounded full run with a machine-readable report:

```powershell
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = Join-Path $env:TEMP ('sc-ui-' + [guid]::NewGuid() + '.json')
npm run test:ui -- --workers=1 --retries=0 --global-timeout=6600000 --reporter=list,json
```

Keep the enclosing job's deadline longer than the 110-minute Playwright limit.
Retain every attempt and inspect all discovered outcomes, exit status and cleanup;
separate filtered passes do not establish one completed matrix.

The [2026-11-03 beta.7 full matrix](../docs/history/verification-0.5-beta-archive.md#windows-full-ui-matrix-2026-11-03)
passed all 37 cases in one run, with no skips or retries, exit 0.

The Windows runner rejects non-Windows hosts. Linux GUI checks run only in an
isolated compositor with synthetic data and an isolated profile. Use KWin,
the KDE portal and KWallet for Plasma qualification. Use Hyprland, its portal
and Secret Service for Hyprland qualification. Record which compositor,
screen-sharing backend and wallet each run exercised. Earlier Windows UI results are preserved in [test-run history](../docs/history/test-runs.md#earlier-electron-ui-runs). Native UI cases exercise shortcuts, Settings Save/Back, owned color-dialog visibility, Alt-drag, resizing, copyable output and hover scrolling while JavaScript is busy.
Synthetic mode makes no model request and cannot load a real vault or capture.
Close other SC instances before shortcut/native tests; clean up all test-owned
windows, hooks, hotkeys and temporary vaults.

For an installed Plasma check, start with an empty test profile. Select
**Save** in Setup and complete KDE's wallet prompt. Restart SC and check that
the profile reopens. In **System Settings → Keyboard → Shortcuts**, add SC,
assign **Open Question** and press the assigned keys while another test window
has focus. For screen sharing, put a different test image on each virtual
display. Check the selected image and size, then cancel a new request and
check that the provider received nothing. [Plasma verification](../docs/VERIFICATION.md#kde-plasma-beta23)

Every resize edge on answer/input and the Settings competing-shortcut workflow
have single-monitor Windows 11 evidence in the dated map above; they belong to
the UI suite, separately from native harness contention assertions. The two
panel persistence cases also exercise a production surface transition to size A,
native edge drags to B and back to A, and restoration of A on a normal
same-profile Windows restart with a synthetic vault. The portable
`tests/main/panel-resize.test.ts` exercises the production resize callback,
file saves and startup at two simulated scales. Use a candidate-specific Windows
run for native input and restart evidence. Standalone
packaged launches and different executable paths retain candidate-specific
evidence. Pre-initialization duplicate races and mixed-DPI qualification remain
open. Historical recorder results retain their candidate/surface limits in
[verification](../docs/VERIFICATION.md). For actual exclusion claims, follow the
[named-recorder procedure](../docs/VERIFICATION.md#capture-exclusion-checks).

### README pictures

The README pictures in [`assets/screenshots/`](../assets/screenshots/) come from
the [Astryx preview](#electron-workflows-and-preview). Start it with
`npm run preview` and add the preview state to `http://127.0.0.1:43155`.
Use only the built-in sample text when you replace them.

| Picture | Preview state | Window size |
| --- | --- | --- |
| `answer-panel.png` | `?surface=input` with the offline example answer | 420 × 180 |
| `offline-example.png` | `?surface=setup`, then **Try an example** | 560 × 480 |
| `settings-panel.png` | `/`, then **Panel** | 760 × 680 |

Take each picture of the `.preview-frame` element with Playwright Chromium.
Set `deviceScaleFactor: 2` and `omitBackground: true`. Use page styles to give
the element the window size, a 1 px `#36383f` border and a 12 px corner radius.
Put the element at the top left of the page. Make the page background
transparent and the element background `#1c1d20`.
Then reduce the PNG to 256 colors.

The preview has its own answer text. To show the offline example answer in the
panel, run this before you open the page:

```js
await page.addInitScript(() => {
  let api;
  Object.defineProperty(window, 'sc', {
    get: () => api,
    set: (bridge) => {
      api = { ...bridge, getState: async () => ({ ...await bridge.getState(),
        answer: 'x = 4\nSubtract 6 from both sides, then divide by 2.' }) };
    }
  });
});
```

### Hyprland panel geometry

On Fedora 44, install Hyprland, KWin, Bubblewrap, GNOME Keyring and the D-Bus session tools.
Run this regression from the repository root after desktop dependency setup.
The first command resolves the pinned Electron runtime before network isolation.

```sh
node -p 'require("./desktop/node_modules/electron")'
npm --prefix desktop run build
bwrap --unshare-pid --unshare-net --die-with-parent --clearenv \
  --setenv PATH /usr/bin:/bin --setenv HOME /tmp --ro-bind / / --dev-bind /dev /dev \
  --proc /proc --tmpfs /tmp -- dbus-run-session -- \
  node --test desktop/tests/linux/panel-settings.mjs
```

The test uses a Lua configuration and reads window dimensions from Hyprland
nested in headless KWin. On builds with the legacy configuration parser, add
`--setenv SC_HYPRLAND_CONFIG legacy` to the Bubblewrap command to exercise the
same scenarios with legacy rules and dispatchers. Hyprland 0.57.2 reads only
Lua, so legacy mode fails there. The suite stops with Hyprland's own
configuration error when the compositor rejects the file. The
key-free preview checks Settings Back and Save, the Question minimum and
restoration on Escape. A controlled capture cancellation checks that a late
Settings load keeps SC hidden. Production checks use a temporary keyring and
separate fresh profiles. Setup must first fit the panel to the first-run help.
Cases that compare automatic sizes then send one typed question. A local
transport fixture returns a fixed answer that fits at 480×144, so the expected
sizes do not depend on the help text. The cases edit Answer text size and
exercise Back and Save in floating and tiled layouts. They compare the actual tiled layout
before opening Settings and after returning. This includes a panel the user
tiled under a float rule, with and without a size change when tiling. They
also open Settings with a second `--action=settings` launch while a tiled or
floating panel is hidden. The cases check placement on Back and preserve the
manual size file. The fixture checks that switching layouts leaves that file
intact. A 654×318 rule on Back or Save must preserve the saved 530×238 size
through restart. Separate cases resize the panel with the real compositor
after it restores floating placement and before SC receives the dispatch reply.
Both the visible panel and the next launch must use that new size. A second
pair holds the first renderer paint on an already floating map. A native
resize before that paint must also survive restart.
One native resize to a previous automatic fit also saves that size.
A virtual Wayland pointer drives
Hyprland's interactive resize binding to change the floating size and drag
back to the earlier size. Each drag is checked on disk and the earlier size
is restored on restart. The test checks that an immediate native resize after
Escape is saved. It also opens Question on a saved 404×160 panel and uses
Escape to restore 404×160. The first tiling command must work without
further panel input or a test-driven repaint. Refloating must restore
404×160 and preserve the size file.

Fresh Setup, ordinary Hide and Show, and startup with a saved profile also
run under a 654×318 floating rule. The test checks automatic fitting for
Setup and compares the original manual size file through exit and restart.
On each path a compositor resize issued while the first map snapshot is
pending must survive restart. Choosing 654×318 manually after the restore
must also reach disk.

The portable `tests/main/panel-resize.test.ts` fixture holds the repaint,
remap or compositor snapshot at the relevant point. It checks that a matching
floating resize reaches disk and returns on a quick Hide and Show. A stale
configure leaves that resize intact. Two real resizes are sampled before Hide
and the latest is restored even when their replies arrive out of order. The
fixture also checks a genuine resize to the old normal bounds both during and
after remap. An Electron-only event at those bounds leaves the confirmed resize
intact. Exit waits for an outstanding size write within a deadline. The tray
Exit test holds a compositor reply and checks that capture issued after Exit
never reaches the synthetic platform boundary. Both the tray and command Exit
hold single-instance ownership during a delayed final rename. A separate case
passes the quit deadline, starts a successor, and releases the old rename
after the successor has saved its own size.
[Linux panel verification](../docs/history/verification-0.5-beta-archive.md#hyprland-panel-geometry-lifecycle-2026-11-20).

The portable `tests/main/panel-window.test.ts` tests the panel window module
through its interface. A fake window, screen, native bridge and Hyprland
adapter replace Electron and the compositor. It checks minimum sizes and
clamping for each desktop, the Windows dialog switch, stale measurements, the
Hyprland size constraint, the first Hyprland map and the placement restore after
Settings. It does not replace the real-compositor checks above.

### Linux startup timing

This script measures a packaged build. It does not pass or fail on a time.
Install the tools from [Hyprland panel geometry](#hyprland-panel-geometry) and `grim`.
Keep the repository on a disk, not in `/tmp`. Run from the repository root:

```sh
npm --prefix desktop run build
(cd desktop && npx electron-builder --linux dir --x64 --publish never)
bwrap --unshare-pid --unshare-net --die-with-parent --clearenv \
  --setenv PATH /usr/bin:/bin --setenv HOME /tmp --ro-bind / / --dev-bind /dev /dev \
  --proc /proc --tmpfs /tmp -- dbus-run-session -- \
  node desktop/tests/linux/startup-timing.mjs --samples 10
```

Add `--cold` to remove SC's own files from the page cache before each launch.
The script checks that none of their pages stay in memory. This does not need root.
System libraries, fonts and the keyring service stay in memory, so this is not
the same as the first launch after a computer start.

Each sample starts SC with a saved synthetic profile, hides the panel, and
shows it again with a second `--action=visibility` launch. There is no model
request. The script prints each sample, the system load, and a table with the
median, minimum, maximum and interquartile range. A failed sample stays in the
output and gives a failing exit code.

| Event | How the script observes it |
| --- | --- |
| Ready | The `READY` entry in `diagnostics.log`. SC writes it after it opens the saved settings. From this point SC accepts a request. Windows writes the same entry. |
| Mapped window | Hyprland's `openwindow` event. The window can still be empty. |
| Visible content | The first `grim` capture that contains the light panel text. The result can be about one 60 Hz frame late. |

Chromium can open each GPU when SC starts. On a computer with two GPUs, the test
session itself can also run on the second one. Hide one GPU to measure the other. For example, add
`--tmpfs /dev/dri --dev-bind /dev/dri/renderD129 /dev/dri/renderD129` after
`--dev-bind /dev /dev`. Close other heavy programs, and compare only results
from the same computer. [Recorded startup times](../docs/VERIFICATION.md#linux-startup-time-2027-01-02)

## Installed updates

Verify installed delivery, automatic restart, expected version, retained settings and cleanup using the candidate-specific update procedure. Check the real vault hashes independently before and after, and use an isolated profile for synthetic retention checks. Keep private feed overrides and runner paths outside source and release assets. Historical local-feed scenarios do not establish public-feed delivery; see [recorded evidence](../docs/VERIFICATION.md) and [installed update history](../docs/history/test-runs.md#installed-update-history).

The published beta.4 → beta.6 **public GitHub** scenario passed **32 ordered
checks**, exit 0, on 2026-11-03, with independent profile/cache restoration
postflight. Its first failed attempt and separate recovery remain preserved;
see [the measured result and limits](../docs/history/verification-0.5-beta-archive.md#public-github-installed-update-2026-11-03).
For this qualification, retain the packaged GitHub configuration and application
payload, bind downloaded bytes to genuine anonymous public assets, and exercise
explicit download and restart. Use nondefault synthetic settings and compare
their values structurally, since serialized property order can differ. Protect
and independently verify original vaults, size files and updater cache; keep
failed attempts, recovery plans and machine-specific runners outside public
source and release assets.

## Recorded evidence and live requests

[Current verification](../docs/VERIFICATION.md), [rewrite history](../docs/history/typescript-rewrite.md) and [test-run history](../docs/history/test-runs.md) retain candidate identities, hashes, failed attempts and their limits.

Mocked tests do not establish provider-account access or real model-answer
quality. A paid campaign needs explicit scope and a cumulative request budget
including all earlier attempts. Keep failed attempts, grade structured primary
answers and displayed first lines independently, and never use substring-only
oracles. The current TypeScript harness and its separate evidence are described below.

## Synthetic visual lab and bounded DeepSeek campaign

The [lab reference](../desktop/tests/lab/README.md) owns fixtures, run IDs,
strict grading and the persistent campaign ledger. New lab code is TS/JS with
HTML/CSS/SVG fixtures; it is excluded from application release assets.

```sh
npm run test:lab
npm run test:deepseek -- --plan
```

These commands are portable and make no provider requests. On an interactive
Windows desktop, after building the native module:

```powershell
npm run test:lab -- --windows
npm run test:lab -- --preview diagram proctoring
```

The proctoring variant is a visual simulation with invented identities and
static indicators. It does not activate camera/microphone monitoring or connect
to OES. Native capture/crop checks, model quality and named-recorder output are
separate results.

The current two-mode source disables live execution because the frozen beta.5 authorization includes retired Balanced runs. Its earlier 49-operation/96-send plan and private counters remain historical; the current offline plan has 33 operations/64 ordinary sends and needs separate approval before any new live campaign.

The historical runner contract required explicit `--live`, `--phase` and an executed `--candidate`
identity, the coordinator-initialized fixed private registry, and the existing
Windows-user encrypted DeepSeek key. Run `npm run test:deepseek -- --identity`
on Windows after the native build. The [lab reference](../desktop/tests/lab/README.md#fixed-beta5-registry-and-executed-identity)
owns initialization and exact commands; live path/budget overrides are rejected.
One ledger covers preflights, failures, restarts and repeats. Beta.5 permits at
most **120 additional attempts**: 2 initial preflights, 11 diagnostic sends,
96 sends for a fresh full 49-operation qualification and 11 explicit reserve
attempts. The historical exhausted campaign stays immutable. Qualification
requires all 49 strict passes under the frozen final code/native identity;
targeted repeats cannot erase a failed qualification. No live requests run under
`verify` or ordinary CI.

Live harness runs use production pipeline/provider methods and actual Windows
capture/crops. They are distinct from production hotkey and typed-Send GUI
workflows. Captures, task/response content and credentials remain in memory;
durable output is allowlisted technical metadata and grading outcomes only.
Strict oracles grade primary answers and formatted first lines independently,
retain failures and reject an expected number found only in an explanation.

## Historical C# suites

The previous application, .NET suites, fixtures and paid-comparison procedure are
archived in [v0.4.14](https://github.com/Ziyadin23/ScreenCompanion/tree/v0.4.14).
To reproduce those historical checks, use that tag's
[test instructions](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.4.14/tests/README.md).
Their results do not verify the current Electron application.
