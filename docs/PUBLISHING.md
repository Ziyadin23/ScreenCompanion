# Publishing SC

## Source and release status

The current source version is **0.5.0-beta.24**.
Use the package manifest for the source version and the release table for
public downloads. [Manifest](../desktop/package.json) · [Release status](../README.md#release-status)

Local beta.24 was built from `061d15b` for Fedora 44 and Windows 11. Its
portable ZIP and standalone README use the release-aware README from
`a38deac`. All five delivered files and both ZIP entries matched the verified
outputs. [Beta.24 checks and hashes](VERIFICATION.md#beta24-local-handoff)

Local beta.23 was built from `c2cdc53` for Fedora 44 and Windows 11. The five
delivered files and both portable ZIP entries matched their build outputs.
[Beta.23 handoff and hashes](VERIFICATION.md#beta23-local-handoff)

Beta.22 includes diagnostic copying on the desktop failure surfaces and the
Linux Settings shortcut-copy fix. The Fedora RPM passed installed clipboard
and startup checks. See the [qualification](VERIFICATION.md#diagnostic-copy-in-beta22-2026-11-28)
and the [beta.22 package and local handoff record](https://github.com/Ziyadin23/ScreenCompanion/pull/184).

Beta.21 introduced a Copy command button for each Linux shortcut.
[Installed beta.21 verification](VERIFICATION.md#linux-command-copy-in-beta21-2026-11-28)

Beta.20 updates the in-app Linux help for Hyprland bindings. The installed
RPM passed focused help and binding checks on Fedora 44. [Beta.20 Linux evidence](VERIFICATION.md#linux-shortcut-help-in-beta20-2026-11-27)

The earlier **0.5.0-beta.20** local build came from `38d1e3e`.
The Linux RPM and all four Windows files passed copied-byte verification.
[Beta.20 local handoff and hashes](VERIFICATION.md#beta20-local-handoff)

The previous local beta.19 was built from
`ebc84d1cad664c18ea496dec5cda9375572d9531`. The four Windows files and Linux RPM
passed copied-byte verification. Windows installed and portable startup passed
with key-free profiles. The Linux RPM passed isolated capture and keyring
recovery checks. [Beta.19 local handoff and hashes](VERIFICATION.md#beta19-local-handoff-2026-11-25)

The earlier local Windows beta.18 was built from
`5c3f59fed119a04ab877727a99f032f974911b27`. It includes typed-question recovery
and the Linux panel correction that followed local beta.17.
[Beta.18 Windows results and hashes](VERIFICATION.md#beta18-windows-question-recovery-2026-11-24)

The verified Windows beta.17 was built from
`c7635e51aeef3d9a9aae312635adf1f0614084ec`.
[Beta.17 local transfer and hashes](VERIFICATION.md#beta17-windows-panel-sizing-2026-11-24)

Windows beta.16 is the latest public Windows prerelease. It uses the installer, portable EXE and two-file ZIP qualified on Windows 11 x64. The separate `README.txt` asset matches the file inside the ZIP byte for byte. Both contain the prepublication snapshot that lists beta.6 as the public download. The [beta.16 release notes](releases/v0.5.0-beta.16.md) describe the published files and [Windows qualification](VERIFICATION.md#beta16-windows-qualification-2026-11-22).

The [beta.16 tag](https://github.com/Ziyadin23/ScreenCompanion/tree/v0.5.0-beta.16) identifies the verified application inputs. The separate release notice adds the license terms and credits for the portable Elevate helper to the notice embedded in the verified packages. It matches the [supplemental notice at `ca860d3`](https://github.com/Ziyadin23/ScreenCompanion/blob/ca860d3d6d9a702c7c6f752df597f9372dcebc99/THIRD_PARTY_NOTICES.txt). Keep the separate notice and SC license with redistributed portable copies. The [third-party source archive](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.5.0-beta.16/ThirdPartySources-v0.5.0-beta.16.zip) includes the corresponding Windows helper source and installer build inputs.

The frozen beta.14 and beta.15 builds retained their package holds. Earlier beta.10–beta.13 candidates have their own evidence, including the [Astryx runtime qualification](https://github.com/Ziyadin23/ScreenCompanion/issues/63). Earlier public Windows prereleases include [beta.6](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.5.0-beta.6) and [beta.4](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.5.0-beta.4), published on 2026-10-30 and 2026-10-26 respectively. The stable C# release remains [v0.4.14](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.4.14).

Moving development to `main` does not close unfinished runtime/recorder checks or
promote the beta to a stable release. Source-only documentation or test changes
do not require a different application binary. Preserve the actual README and
verification snapshot associated with every already distributed build.

The public repository retains its `ScreenCompanion` URL. Product/executable names
use SC; historical URLs and asset names retain their actual identifiers.

The approved SC icon master is [sc-icon.png](../assets/brand/sc-icon.png).
Windows builds use the [multiresolution ICO](../assets/brand/sc-icon.ico) for
the application and NSIS installer and uninstaller. The Linux package uses the
[512 px PNG](../assets/brand/sc-icon-512.png). Vite includes the image resources
for the window, tray and renderer in the application bundles.

## Distribution build

1. Resolve the primary checkout through `git rev-parse --path-format=absolute --git-common-dir`, then read its parent workspace's `AGENTS.md` and private-operations route to current artifacts, lab state and unfinished checks. See [private workspace discovery](DEVELOPMENT.md#private-workspace-discovery); a linked worktree's arbitrary parent is not that workspace.
2. Use a new version for each changed application binary intended for distribution.
   Update `desktop/package.json` and both root package-version fields in
   `desktop/package-lock.json`, then reconcile README/status and private context.
   Search `README.md`, `docs/` and `desktop/REWRITE.md` for the previous current
   version; update operational instructions and current-status text against the
   package version and README release status, preserving dated evidence for
   earlier builds. The version tool reads the first two cells of the README
   candidate row and the version sentences in this guide and the status page.
   Keep those labels when editing the surrounding text.
   [Version preparation test](../tools/agent-workflow/tests/delivery.test.ts)
3. On Windows x64, install Node.js 22.13 or later, Visual Studio C++ Build Tools and the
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

   The .NET 10 SDK and Windows Desktop runtime are needed only by the test-only
   legacy vault fixture. The application includes its Electron runtime.
4. `package:win` writes both `SC-Setup-v<version>.exe` (NSIS per-user installer)
   and `SC-v<version>.exe` (portable) under `desktop/dist/`. `package:installer`
   builds only the installer. `package:zip` creates the portable ZIP containing
   exactly its EXE and `README.txt`, and prints SHA-256 digests. All packaging
   commands use `--publish never`; none publishes a GitHub release.
5. Complete the applicable [verification gates](VERIFICATION.md), including
   packaged startup, standalone activation, clean-account/machine and named-recorder
   output checks before making corresponding compatibility claims.

Windows packages retain English (`en-US`) and Russian (`ru`) Chromium locale
resources. Question and answer text can use other languages. Renderer libraries
are included in Vite's production bundles; Windows-specific file exclusions omit
their redundant `node_modules` copies while retaining the main-process dependency
graph, native bridge, Electron runtime and licensing. The Windows application
file list includes `package.json` and the compiled `out/main`, `out/preload`
and `out/renderer` trees. Keep the broader `out/**/*` rule in the other
platform file lists because electron-builder also collects shared matches.
Both Windows package commands check that
`app.asar` contains only `package.json`, `node_modules` and `out` at the root
and only the three production directories under `out`. They also check that
each entry point contains data. Validate dependency contents and matched
control/optimized package sizes as part of qualification.

[Packaged renderer script and stylesheet checks](../desktop/scripts/verify-windows-asar.mjs)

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

For beta.24, the output is `desktop/dist/SC-v0.5.0-beta.24-x86_64.rpm`.
The packaging command checks the production entry points and the exclusion of
`out/preview`. To test that exclusion against a built preview, run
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
paths outside public source. Unsigned builds retain HTTPS and file-digest checks;
when signing credentials become available, configure Windows signing so updater
publisher verification can additionally apply. Do not embed signing credentials
or disable signature verification.

## Verify and publish

1. Verify the EXE's platform, embedded version, product name, size and SHA-256.
   Check ZIP integrity and exact entries; compare archived EXE/README bytes with
   the intended source assets. Also check installer/update metadata and blockmap
   consistency. Assets contain only key-free builds/documentation;
   vaults, private bundles, credentials, screenshots and recordings stay outside them.
2. Update the README and release notes with the actual publication state, named
   runtime/recorder checks and remaining limits. Keep mocked assertions, real
   Windows checks and live API results distinct.
3. Commit the intended public source/documents and push the source and matching
   annotated version tag without rewriting published history.
4. Upload assets to a draft release. Compare GitHub-reported sizes and SHA-256
   digests with the verified local files before publishing, then repeat against
   the public release.
5. Record commit/tag, asset hashes, publication status and resulting private lab
   state in the parent workspace's `PROJECT_CONTEXT.md`.

## Licensing and beta.4 release materials

SC project code uses the root [MIT license](../LICENSE). Keep `license: "MIT"`
synchronized in `desktop/package.json` and the root package entry of its lockfile.
The copyright attribution uses the maintainer's public handle, Ziyadin23.
[Third-party notices](../THIRD_PARTY_NOTICES.txt) cover the pinned production npm
dependencies, native headers, Electron and installer components. Review them
when dependencies or packaging change. Retain Electron's `LICENSE.electron.txt`
and `LICENSES.chromium.html` inside both application payloads.
Beta.5 and beta.6 include byte-identical copies of the MIT license and third-party
notices from their respective source revisions under `resources/LICENSE.txt` and
`resources/THIRD_PARTY_NOTICES.txt` in both installer and portable payloads.

The beta.4 release reuses the already verified executables and two-file ZIP.
Publish their original README snapshot alongside the
[beta.4 release notes](releases/v0.5.0-beta.4.md). Later evidence must not be
presented as if it were in the original packaged README. Licensing was selected
after the build, so its embedded package metadata retains `UNLICENSED`; the
separate MIT license grants the current rights for SC-owned code. A changed
executable, including a rebuild to embed new licensing files, needs a new version
and the applicable Windows verification/local delivery checks.

Upload these additional assets with the binaries/update files:

- `LICENSE.txt`, byte-identical to the root license.
- `THIRD_PARTY_NOTICES.txt`, byte-identical to the source notice.
- `ThirdPartySources-v0.5.0-beta.4.zip`, with upstream StdUtils 1.14 source,
  Nsis7z 19.00 overlay/distribution, matching 7-Zip 19.00 source and SpiderBanner
  source. Include original licenses, origin URLs and archive checksums. Verify
  the bundled StdUtils/Nsis7z DLLs against the upstream distributions.
- `SHA256SUMS.txt`, covering every uploaded asset except itself.

Create the GitHub release as a **draft prerelease** with `make_latest: false`.
Check successful CI for its exact source commit, remote annotated tag identity,
all uploaded sizes/digests, local archive integrity and update metadata before
publishing the draft. Draft assets do not activate public updates. Retain the
stable v0.4.14 release and historical tags/assets. Record the draft URL, source
commit and remaining checks in the private workspace context.

The beta.4 draft was published on **2026-10-26 at 12:53:02 UTC**, retaining its
prerelease flag and `make_latest: false`. All ten published asset sizes/SHA-256
digests match the verified local files. Its annotated tag still points to
`035ba31d9da59cb8b965358dfa22a60f97e79ab4`; later test/documentation changes do not
rewrite that tag or the packaged README. The GitHub latest-stable endpoint remains
v0.4.14. Public asset availability does not establish an installed-client update
result; the documented local HTTP update checks retain their separate scope.

Changes to source-only documentation after a release do not rewrite its packaged
README or binaries. The previous C# publishing procedure remains available in
[the v0.4.14 snapshot](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.4.14/docs/PUBLISHING.md).
