# Publishing SC

## Source and release status

The current source version is **0.5.0-beta.25**.
Use the package manifest for the source version and the release table for
public downloads. [Manifest](../desktop/package.json) · [Release status](../README.md#release-status) · [Historical beta verification](history/verification-0.5-beta-archive.md)

| Release / candidate | Scope | Notes and evidence |
| --- | --- | --- |
| Local candidate **0.5.0-beta.24** (`061d15b`) | Fedora 44 and Windows 11 local handoff | Five-file handoff and both ZIP entries passed verification. [Beta.24 checks and hashes](VERIFICATION.md#beta24-local-handoff) |
| Public Fedora prerelease **fedora-v0.5.0-beta.23** (`c2cdc53`) | First public Fedora 44 x86-64 RPM (KDE Plasma and Hyprland) | Published 2026-11-29. [Fedora release notes](releases/fedora-v0.5.0-beta.23.md) · [Beta.23 handoff](VERIFICATION.md#beta23-local-handoff) |
| Public Windows prerelease **v0.5.0-beta.16** (`e85a863`) | Latest public Windows 11 x64 installer, portable EXE and ZIP | Includes package size reduction (-108.4 MiB unpacked) and supplemental Elevate notice. [Beta.16 release notes](releases/v0.5.0-beta.16.md) · [Windows qualification](history/verification-0.5-beta-archive.md#beta16-windows-qualification-2026-11-22) |
| Local candidates **beta.17–beta.22** | Intermediate Fedora and Windows local handoffs | Revision IDs, checks and SHA-256 hashes live in the [historical beta verification archive](history/verification-0.5-beta-archive.md). |
| Earlier Windows prereleases **v0.5.0-beta.6**, **v0.5.0-beta.4** | Historical public Windows prereleases | [Beta.6 release notes](releases/v0.5.0-beta.6.md) · [Beta.4 release notes](releases/v0.5.0-beta.4.md) |
| Latest stable **v0.4.14** | Previous C# Windows application | [v0.4.14 release](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.4.14) |

For the published `v0.5.0-beta.16` portable EXE, keep the separate
[supplemental notice](https://github.com/Ziyadin23/ScreenCompanion/blob/ca860d3d6d9a702c7c6f752df597f9372dcebc99/THIRD_PARTY_NOTICES.txt)
(which adds Elevate helper license terms) and MIT license with redistributed
copies. Its [third-party source archive](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.5.0-beta.16/ThirdPartySources-v0.5.0-beta.16.zip)
contains the helper source and installer build inputs.

Moving development to `main` does not close unfinished runtime/recorder checks or
promote the beta to a stable release. Source-only documentation or test changes
do not require a different application binary. Preserve the actual README and
verification snapshot associated with every already distributed build.

The public repository retains its `ScreenCompanion` URL. Product/executable names
use SC; historical URLs and asset names retain their actual identifiers.

The SC icon is drawn in [assets/brand/source](../assets/brand/source). Render its PNG
and ICO files with `npm --prefix desktop run brand:export`, and commit them together
with the changed source. [Brand assets](../assets/brand/README.md) describes each file.
Windows builds use the [multiresolution ICO](../assets/brand/sc-icon.ico) for
the application and NSIS installer and uninstaller. The Linux package uses the
[512 px PNG](../assets/brand/sc-icon-512.png). Vite includes the image resources
for the window, tray and renderer in the application bundles.

## Distribution build

1. Resolve the primary checkout through `git rev-parse --path-format=absolute --git-common-dir`, then read its parent workspace's `AGENTS.md` and private-operations route to current artifacts, lab state and unfinished checks. See [private workspace discovery](DEVELOPMENT.md#private-workspace-discovery); a linked worktree's arbitrary parent is not that workspace.
2. Use a new version for each changed application binary intended for distribution.
   Run the version helper from the repository root to update `desktop/package.json`,
   both root fields in `desktop/package-lock.json`, `README.md`, `docs/PUBLISHING.md`
   and `docs/STATUS.md` together:

   ```sh
   npm --prefix desktop run version:bump -- <version>
   npm --prefix desktop run version:check
   ```

   Keep the README candidate row (`| Local candidate source | **<version>** |`)
   and the single version sentences in this guide and `docs/STATUS.md` intact so
   `version:check` continues to match. Reconcile any dated release notes and
   private context while preserving dated evidence for earlier builds.
3. Keep third-party license notices synchronized whenever production dependencies
   change:

   ```sh
   npm --prefix desktop run notices:generate
   npm --prefix desktop run notices:check
   ```

   CI runs `version:check` and `notices:check` on every application build.
4. On Windows x64, install Node.js 22.13 or later (matching `.node-version`), Visual Studio C++ Build Tools and the
   Windows SDK. From `desktop/`, run:

   ```powershell
   npm ci
   npm run verify
   npm run native:build
   npm run test:windows
   npm run test:ui
   npm run package:win
   npm run package:zip
   ```

   The `.NET 10` SDK and Windows Desktop runtime are needed only by the test-only
   legacy vault fixture (planned for retirement at `v1.0.0`). The application includes its Electron runtime.
5. `package:win` writes both `SC-Setup-v<version>.exe` (NSIS per-user installer)
   and `SC-v<version>.exe` (portable) under `desktop/dist/`. `package:installer`
   builds only the installer. `package:zip` writes standalone
   `desktop/dist/SC-v<version>-README.txt` alongside `SC-v<version>.zip`
   (rendered from `desktop/scripts/README-PORTABLE.txt`, a release-neutral guide
   that avoids embedding stale download tables), packages exactly the portable EXE
   and identical `README.txt` bytes inside the ZIP, and prints SHA-256 digests.
   Check the README and the ZIP as described in
   [portable README checks](#portable-readme-checks).
   All packaging commands use `--publish never`; none publishes a GitHub release.
6. Complete the applicable [verification gates](VERIFICATION.md), including
   packaged startup, standalone activation, clean-account/machine and named-recorder
   output checks before making corresponding compatibility claims.

Windows packages retain English (`en-US`) and Russian (`ru`) Chromium locale
resources. Question and answer text can use other languages. Renderer-only
libraries live in `devDependencies` because Vite bundles them into `out/renderer`.
As a result, neither Windows nor Linux packaging needs manual `node_modules`
exclusion lists to omit renderer packages; `electron-builder` ships only runtime
`dependencies`, the native bridge, Electron runtime and licenses.

The Windows application file list includes `package.json` and the compiled
`out/main`, `out/preload` and `out/renderer` trees. Both Windows package commands
check that `app.asar` contains only `package.json`, `node_modules` and `out` at
the root and only the three production directories under `out`, and that each
entry point contains data.
[Packaged renderer script and stylesheet checks](../desktop/scripts/verify-windows-asar.mjs)

### Portable README checks

A reader opens this plain-text file outside the repository. Two checks cover it:

- **Contents.** `npm run verify` renders the template and runs the
  [README tests](../desktop/tests/scripts/maintenance-scripts.test.ts). The file
  must have sections for setup, default shortcuts, troubleshooting, updates and
  documentation. The listed keys must match the application defaults. Every
  link must be an absolute `https` address, with no repository-relative path.
- **Matching copies.** After `package:zip`, run
  [verify-windows-zip.ps1](../.github/scripts/verify-windows-zip.ps1) from
  `desktop/` with PowerShell 7. The standalone `SC-v<version>-README.txt` and the
  `README.txt` in the ZIP must both match the rendered template. The ZIP must
  contain only that `README.txt` and the portable EXE. Windows CI and the release
  workflow run this check.

The README links to the user guide on `main` and says that the guide can differ
from the packaged version. Do not link to the packaged version's tag: a local beta
has no public tag, so that link returns 404. The README also tells readers that
the start of the [user guide](USER_GUIDE.md) links to the guides for public
Windows releases. Keep those links current. When setup, default shortcuts or
troubleshooting change in the user guide, update the template too.

## Local beta handoff

After a beta application change, build a new version and test the packages
with an isolated key-free profile. For Windows,
deliver the installer, portable EXE, two-file portable ZIP and versioned README.
For a Fedora candidate, include the verified x86-64 RPM. Beta.24 delivered all
five files. [Beta.24 file list and hashes](VERIFICATION.md#beta24-local-handoff)

Use the transfer folder configured in the primary private workspace. Keep
earlier versions. Compare the SHA-256 digest of each delivered file with its
build output. Check that the EXE and README inside the ZIP match the standalone
copies. Update the private latest-build record with the version, filenames and
hashes. Keep the transfer location and private delivery evidence in
`PROJECT_CONTEXT.md`. GitHub publication is a separate step.
[Private workspace discovery](DEVELOPMENT.md#private-workspace-discovery)

## Linux RPM

On Fedora 44 x86-64, install Node.js 22.13 or later, npm, `rpm-build` and
`libxcrypt-compat`. Run these commands from the repository root.

```sh
npm --prefix desktop ci
npm --prefix desktop run verify
npm --prefix desktop run package:rpm
```

The output is `desktop/dist/SC-v<version>-x86_64.rpm`.
`package:rpm` runs [verify-linux-asar.mjs](../desktop/scripts/verify-linux-asar.mjs)
to validate `app.asar` root keys (`node_modules`, `out`, `package.json`),
production `out` directories (`main`, `preload`, `renderer` with `out/preview`
excluded), non-empty production entry points and packaged renderer script and
stylesheet assets. To test `out/preview` exclusion against a built preview, run
`npm --prefix desktop run preview:astryx -- build` before packaging.

The Fedora target uses Wayland and PipeWire. The RPM accepts the KDE portal
with KWallet or the Hyprland portal with GNOME Keyring. New profiles use the
session's Secret Service. On KDE this lets KWallet show its creation or unlock
prompt on Setup Save. Existing profiles use their original backend. The RPM installs `wl-clipboard` for the
native startup error dialog's Copy action. The desktop identity is
`io.github.ziyadin23.sc`. Users install newer RPMs with DNF. Before publication verify installation,
desktop launch, portal monitor selection and full-resolution capture, keyring
failure/recovery, compositor bindings, duplicate launch, package upgrade and
recording visibility in isolated environments. Source and portable tests do not
establish these results. The first public Fedora RPM is beta.23, published
on 29 November 2026 from `c2cdc53`. [Release and assets](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/fedora-v0.5.0-beta.23)

For a Fedora-only prerelease, tag the package's source revision as
`fedora-v<version>`. Leave the GitHub **Latest release** flag off. Upload the
RPM, its checksum list, the project license and the third-party notices.
The Windows updater looks for a version tag and Windows installer metadata.
With the Fedora beta.23 tag in its feed, the updater shipped in Windows
betas .4, .6 and .16 selected the published Windows beta.16 metadata.

**Planned Fedora upgrade channel:** future work will evaluate a Fedora DNF
repository (via Fedora COPR or a GitHub Pages static DNF repo) so Linux users
can update with `dnf upgrade` instead of downloading individual RPMs.

## Installer update feed

`electron-updater` reads the packaged GitHub feed for
`Ziyadin23/ScreenCompanion`. The installed Windows edition checks at startup.
Users download and install updates from Settings. Portable and preview builds have
no updater. The installer is per-user, never requests elevation, creates Desktop
and Start menu shortcuts and preserves existing local vault files on uninstall.
No GitHub token or user API key is shipped to the update feed.

For every installer release, upload the matching `SC-Setup-v<version>.exe`,
its `.blockmap` and the generated `latest.yml` metadata to the same GitHub
release. With this GitHub provider, beta releases also use `latest.yml`; the
release prerelease flag and application version control beta eligibility. Preserve generated
SHA-512 values and sizes; verify them against the actual installer. Mark beta
releases as prereleases and stable releases as stable. Do not repoint a stable
channel to a beta. Published C# assets cannot serve as Electron update packages.
The feed does not offer draft releases.

Keep `appId` and install identity stable. Test a real per-user installation and a
local HTTP update from an older installed version with isolated profiles before
claiming update delivery. Verify restart, version, stored settings, failed
checks/downloads and explicit installation. Keep local feed overrides and lab
paths outside public source.

**Planned Windows code signing:** unsigned builds retain HTTPS and file-digest
checks. Future work will evaluate Windows code signing (such as SignPath
Foundation or Azure Trusted Signing) so updater publisher verification and
SmartScreen reputation can apply. Do not embed signing credentials or disable
signature verification.

## Verify and publish

### Automated draft release workflow

`.github/workflows/release.yml` automates draft GitHub release assembly on
version tags (`v*` or `fedora-v*`) or manual `workflow_dispatch`:

- Builds the Windows installer, `.blockmap`, `latest.yml`, portable EXE,
  standalone `SC-v<version>-README.txt` and two-file portable ZIP (using
  `desktop/scripts/README-PORTABLE.txt`) on Windows x64.
- Builds and verifies the Fedora x86-64 RPM in a Fedora container on Linux.
- Generates `SHA256SUMS.txt` covering every asset attached to the draft release
  except itself (including previously attached assets on partial-target draft
  updates).
- Uploads the platform artifacts alongside byte-identical `LICENSE.txt` and
  `THIRD_PARTY_NOTICES.txt` into a **draft** GitHub release (`make_latest: false`
  for prereleases).

Draft releases never activate public updates until a maintainer verifies all
assets and publishes the draft manually. Before publishing a Windows draft
release, attach `ThirdPartySources-v<version>.zip` and regenerate
`SHA256SUMS.txt` to include it.

### Manual verification before publishing

1. Verify each EXE's platform, embedded version, product name, size and SHA-256.
   Check ZIP integrity and exact entries; compare archived EXE/README bytes with
   the intended source assets. Check installer/update metadata, blockmap and RPM
   metadata consistency. Assets contain only key-free builds/documentation;
   vaults, private bundles, credentials, screenshots and recordings stay outside them.
2. Update the README and release notes with the actual publication state, named
   runtime/recorder checks and remaining limits. Keep mocked assertions, real
   Windows checks and live API results distinct.
3. Commit the intended public source/documents and push the source and matching
   annotated version tag without rewriting published history.
4. Compare GitHub-reported draft asset sizes and SHA-256 digests against
   `SHA256SUMS.txt` and verified local outputs before publishing, then repeat
   against the public release.
5. Record commit/tag, asset hashes, publication status and resulting private lab
   state in the parent workspace's `PROJECT_CONTEXT.md`.

## Licensing and release materials

SC project code uses the root [MIT license](../LICENSE). Keep `license: "MIT"`
synchronized in `desktop/package.json` and the root package entry of its lockfile.
The copyright attribution uses the maintainer's public handle, Ziyadin23.
[Third-party notices](../THIRD_PARTY_NOTICES.txt) cover the pinned production npm
dependencies, native headers, Electron and installer components. Regenerate and
verify them with `npm --prefix desktop run notices:generate` and `notices:check`
whenever dependencies or packaging change. Retain Electron's `LICENSE.electron.txt`
and `LICENSES.chromium.html` inside both application payloads.

Upload these supporting assets with every public release:

- `LICENSE.txt`, byte-identical to the root license.
- `THIRD_PARTY_NOTICES.txt`, byte-identical to the source notice.
- `SHA256SUMS.txt`, covering every uploaded asset except itself.
- Upstream source archives (such as `ThirdPartySources-v<version>.zip`) when
  required by bundled third-party licenses.

Create every GitHub release as a **draft** first (`prerelease: true` and
`make_latest: false` for betas). Retain the stable `v0.4.14` release and
historical tags/assets. Changes to source-only documentation after a release do
not rewrite its packaged README or binaries. Historical beta.4 release details
remain in the [beta.4 release notes](releases/v0.5.0-beta.4.md), and the previous
C# publishing procedure remains in [the v0.4.14 snapshot](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.4.14/docs/PUBLISHING.md).
