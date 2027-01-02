<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/readme-banner-dark.svg">
  <img src="assets/brand/readme-banner-light.svg" width="100%" alt="ScreenCompanion">
</picture>

# SC answers questions about your screen

Capture your screen or type a question. Read the answer in a small panel beside your work.

[**Download**](#release-status) · [Quick start](#quick-start) · [User guide](docs/USER_GUIDE.md) · [Website](https://ziyadin23.github.io/screencompanion-website/) · [Discussions](https://github.com/Ziyadin23/ScreenCompanion/discussions) · [Contribute](CONTRIBUTING.md)

[![Desktop checks](https://img.shields.io/github/actions/workflow/status/Ziyadin23/ScreenCompanion/desktop.yml?branch=main&label=checks&style=flat-square&labelColor=17181B)](https://github.com/Ziyadin23/ScreenCompanion/actions/workflows/desktop.yml) [![Windows release](https://img.shields.io/github/v/release/Ziyadin23/ScreenCompanion?include_prereleases&filter=v*&label=Windows&style=flat-square&labelColor=17181B&color=9AB9ED)](https://github.com/Ziyadin23/ScreenCompanion/releases) [![Fedora release](https://img.shields.io/github/v/release/Ziyadin23/ScreenCompanion?include_prereleases&filter=fedora-v*&label=Fedora&style=flat-square&labelColor=17181B&color=9AB9ED)](https://github.com/Ziyadin23/ScreenCompanion/releases) [![Downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FZiyadin23%2FScreenCompanion%2Fstats%2Fdownloads.json&style=flat-square&labelColor=17181B&color=9AB9ED)](https://github.com/Ziyadin23/ScreenCompanion/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-9AB9ED?style=flat-square&labelColor=17181B)](LICENSE)

<p><img src="assets/screenshots/answer-panel.png" width="480" alt="SC answer panel. Answer: x = 4. Subtract 6 from both sides, then divide by 2. Below the answer is a question field with a Send button and a Send with screenshot button."></p>

</div>

> [!NOTE]
> SC is beta software for Windows 11 x64 and Fedora 44 x86-64. Some setups still need testing. Read the [privacy rules and limits](#privacy-and-limits) first.

## Features

<table>
<tr>
<td width="50%" valign="top">

**Ask about your screen**

Capture one monitor and get an answer to the question on it. On Linux, you choose the monitor in the system dialog.

</td>
<td width="50%" valign="top">

**Ask by typing**

Type a question and press **Enter**. SC sends only your text. Add a screenshot when you want one.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**A small answer panel**

Keep the answer visible while you work. Select and copy its text. Change the panel size, colors, font size and transparency.

</td>
<td width="50%" valign="top">

**Answer modes**

Choose Default, Brief, Explain steps, Translate to English or Summarize. Or write your own instruction.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Two ways to read a screenshot**

**Thorough** (default) sends the full monitor to find the question, then reads and answers it. It normally makes three API calls. **Direct screenshot** makes one call with the full monitor. It needs an answer model that reads images. [Compare them](docs/PIPELINE.md#pipeline-modes)

</td>
<td width="50%" valign="top">

**No history in SC**

SC keeps no history of your screenshots, questions or answers. It encrypts your API key and settings on your computer.

</td>
</tr>
</table>

### Supported services

<div align="center">

**OpenAI** · **Groq** · **Google Gemini** · **Mistral** · **OpenRouter** · **DeepSeek**

</div>

Use your own API key from one of these services. The service can charge you for each request. [Choose a service and models](docs/USER_GUIDE.md#service-and-model-selection)

### Screenshots

<p align="center">
<img src="assets/screenshots/offline-example.png" width="408" alt="Offline example in SC setup. Question: find the value of x, 2x + 6 = 14. Answer: x = 4. Subtract 6 from both sides, then divide by 2.">
<img src="assets/screenshots/settings-panel.png" width="391" alt="Panel page in SC Settings. An answer preview is above the sliders for background transparency and answer text size.">
</p>

These pictures show the built-in [offline example](docs/USER_GUIDE.md#try-the-offline-example) and **Settings → Panel**. All pictures on this page show a preview of the 0.5.0-beta.25 source with sample text. The published betas look different in places and do not have the offline example.

## Release status

| Edition | Version | Downloads and notes |
| --- | --- | --- |
| Latest published Windows beta | **v0.5.0-beta.16** | [Installer](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.5.0-beta.16/SC-Setup-v0.5.0-beta.16.exe) · [Portable ZIP](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.5.0-beta.16/SC-v0.5.0-beta.16.zip) · [Portable EXE](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.5.0-beta.16/SC-v0.5.0-beta.16.exe) · [Release notes and licenses](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.5.0-beta.16) |
| Latest published Fedora 44 beta | **0.5.0-beta.23** | [RPM](https://github.com/Ziyadin23/ScreenCompanion/releases/download/fedora-v0.5.0-beta.23/SC-v0.5.0-beta.23-x86_64.rpm) · [Checksums](https://github.com/Ziyadin23/ScreenCompanion/releases/download/fedora-v0.5.0-beta.23/SHA256SUMS.txt) · [Release notes and licenses](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/fedora-v0.5.0-beta.23) |
| Latest stable, previous C# app | **v0.4.14** | [EXE](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.4.14/SC-v0.4.14.exe) · [ZIP](https://github.com/Ziyadin23/ScreenCompanion/releases/download/v0.4.14/SC-v0.4.14.zip) · [Release notes](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.4.14) |
| Local candidate source | **0.5.0-beta.25** | Windows and Fedora. [Build from source](#build-and-further-documentation) · [Beta.24 package checks](docs/VERIFICATION.md#beta24-local-handoff) |

## Quick start

### Windows 11 x64

1. **Install.** Close any running copy of SC. [Download](#release-status) the installer and run it. You do not need administrator rights. For a portable copy, extract the ZIP and run its EXE. The files are not signed, so Windows can show a warning.
2. **Connect a service.** Choose your API service, enter its key and select **Save**. SC does not send a model request when you save.
3. **Ask.** Press **Ctrl+Alt+Space** to ask about your screen. Press **Ctrl+Enter** to open **Question**, type your text and press **Enter**.
4. **Control the panel.** Press **Ctrl+/** to hide or show it. Later launches start hidden.

To update an installed copy, open **Settings → Updates**. To update a portable copy, close SC and replace the EXE. Your settings stay. [Setup and migration](docs/USER_GUIDE.md#setup-and-migration) · [Updates](docs/USER_GUIDE.md#application-updates)

### Fedora 44 x86-64 on Wayland

SC runs on KDE Plasma and Hyprland. On Hyprland, first [install the portal and keyring](docs/USER_GUIDE.md#linux-setup-and-controls).

1. **Install.** Close any running copy of SC. [Download](#release-status) the RPM. To check the file first, see the [release notes](docs/releases/fedora-v0.5.0-beta.23.md#install-or-update). In the download folder, run:

   ```sh
   sudo dnf install ./SC-v0.5.0-beta.23-x86_64.rpm
   ```

2. **Connect a service.** Open **SC** from the application menu. Choose your API service, enter its key and select **Save**. On Plasma, follow the wallet prompt.
3. **Ask.** Move the pointer over the panel to show its buttons. Select **Question**, type your text and press **Enter**. To ask about your screen, select **Capture screen** and choose a monitor.
4. **Add shortcuts.** Assign keys in [Plasma System Settings](docs/USER_GUIDE.md#kde-plasma-shortcuts) or in your [Hyprland configuration](docs/USER_GUIDE.md#hyprland-bindings).

If you hide SC, open it again from the application menu. To update, install the newer RPM in the same way.

## Shortcuts

These are the default shortcuts for the Windows beta.

| Default shortcut | Action |
| --- | --- |
| **Ctrl+Alt+Space** | Capture the foreground app's monitor and answer. |
| **Ctrl+Enter** | Open question input; while typing, send text with a fresh screenshot. |
| **Ctrl+/** | Hide/show the current panel or Settings. |
| **Ctrl+I** | Open Settings. |
| **Ctrl+Alt+T** | Open/close the capture-exclusion test panel. |
| **Ctrl+Backspace** | Exit SC. |

Change them in **Settings → Answer & shortcuts → Keyboard shortcuts**. Linux uses the panel buttons and the shortcuts that you assign in Plasma or Hyprland.

## Privacy and limits

- **What leaves your computer.** SC sends your question to the service that you choose. A screenshot request also sends a picture of the full monitor. This is true for **Thorough** and for **Direct screenshot**. The service applies its own data retention policy.
- **Your API key.** SC stores it encrypted on your computer. On Windows, the file is in `%LOCALAPPDATA%\SC` and is protected for your Windows account. On Linux, the file is usually in `~/.config/SC` and needs an unlocked desktop keyring.
- **Recordings on Linux.** SC windows can appear in recordings and screen shares.
- **Recordings and screen shares on Windows.** SC asks Windows to leave its windows out of recordings and screen shares. This is not guaranteed. In one Microsoft Edge recording with beta.16, the tested SC windows did not appear. Other recorders were not tested with beta.16. Check your saved video or the stream that others receive. The tray icon stays visible.
- **Answers.** An AI model can be wrong. Live answer accuracy still needs testing.
- **Not tested yet.** On Windows, with beta.16: other recorders, screen shares, a new user account, a clean computer and two monitors with different scales. On Linux: two physical monitors. Windows 10 is not supported.

Read the full [privacy details](docs/USER_GUIDE.md#privacy), the [test results and platform support](docs/VERIFICATION.md#platform-support) and [what to do when a request fails](docs/USER_GUIDE.md#diagnose-a-failure).

## Build and further documentation

You need Node.js 22.13 or later. You do not need an API key for the previews or the tests. Run these commands from the repository root:

```sh
npm run setup         # install dependencies
npm run preview       # Settings and Setup in your browser
npm run preview:ui    # desktop panel with sample text
npm run verify        # type check, lint, tests and build
```

| Document | Contents |
| --- | --- |
| [User guide](docs/USER_GUIDE.md) | Setup, controls, models, privacy and troubleshooting |
| [Project status](docs/STATUS.md) | Current and unfinished work |
| [Verification](docs/VERIFICATION.md) | Test results, failures and support limits |
| [Architecture](ARCHITECTURE.md) | System layers, data flow and source folders |
| [Tests](tests/README.md) | Test commands, [preview links](tests/README.md#electron-workflows-and-preview) and build tools |
| [Publishing](docs/PUBLISHING.md) | Windows and Fedora packages and releases |
| [Development guide](docs/DEVELOPMENT.md) | Full workflow and a [list of all documents](docs/DEVELOPMENT.md#document-ownership) |

## Contributing

Bug reports, documentation fixes and code changes are welcome. Start with the [contributing guide](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Report a security problem through the [security policy](SECURITY.md), not in a public issue.

[![good first issue](https://img.shields.io/github/issues/Ziyadin23/ScreenCompanion/good%20first%20issue?label=good%20first%20issue)](https://github.com/Ziyadin23/ScreenCompanion/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)

## License

SC uses the [MIT license](LICENSE). You can use, change and share it, also in commercial products. Keep the copyright and license notice with each copy. [Third-party components](THIRD_PARTY_NOTICES.txt) have their own terms. If you share the beta.16 portable EXE, include its separate third-party notice. [Notice instructions](docs/releases/v0.5.0-beta.16.md#files-and-notices)
