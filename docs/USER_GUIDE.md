# SC user guide

This guide covers the beta.25 candidate for Fedora and Windows. The latest
public Windows beta is v0.5.0-beta.16. For the controls in that download,
see the [published Windows guide](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.5.0-beta.16/docs/USER_GUIDE.md)
and [beta.16 release notes](releases/v0.5.0-beta.16.md). Earlier releases have
versioned guides for [Windows beta.6](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.5.0-beta.6/docs/USER_GUIDE.md) and the [stable C# v0.4.14](https://github.com/Ziyadin23/ScreenCompanion/blob/v0.4.14/docs/USER_GUIDE.md).

## Linux setup and controls

Use a Fedora 44 x86-64 Wayland session with PipeWire. On Plasma, SC uses the KDE
screen-sharing portal and KWallet. On Hyprland, install the matching portal and
GNOME Keyring. The Hyprland portal comes from a separate Fedora repository.

Download the Fedora beta.23 RPM and its checksum list. [Fedora release and checksum instructions](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/fedora-v0.5.0-beta.23)

Close any running copy of SC. In the folder containing the downloaded RPM, run
`sudo dnf install ./SC-v0.5.0-beta.23-x86_64.rpm`. Open **SC** from the
application menu, choose your API service, enter its key and select **Save**.
Starting with beta.24, you can [try the offline example](#try-the-offline-example) before connecting a service.
If Plasma asks to create or unlock a wallet, follow the KWallet prompt.
Setup saves the key without sending a model request. [Build the Fedora RPM](PUBLISHING.md#linux-rpm)

SC uses the desktop's Secret Service to store the encryption key. On Fedora
Plasma, KDE can create the wallet the first time you select **Save**. An
existing wallet may ask you to unlock it. SC saves the encrypted settings in
`$XDG_CONFIG_HOME/SC/sc.linux.key` (usually `~/.config/SC/sc.linux.key`).
A profile created through the direct KWallet interface keeps its
`sc.linux.kwallet6.key` file and continues to use that interface.

If setup cannot save, open or unlock your desktop wallet and select **Save**
again. If you dismissed the wallet prompt and Save still fails, close SC,
reopen it and enter your key again. If SC cannot open existing settings after a desktop change, unlock
the wallet where you first saved them and restart SC. You can reopen SC in
the original desktop session to use that wallet.

After setup, hover over the panel or focus its controls with the keyboard to reveal
**Capture screen**, **Question**, **Settings**, **Hide** and **Exit**. Choose Capture screen, or use Ctrl+Enter / Send with screenshot from Question, then select one monitor in
the desktop screen-sharing prompt. SC allows up to two minutes for the prompt
and initial video. Enter / Send in Question sends only text and does not open
the portal. Cancellation or failure makes no provider request and retains the
prior answer and any unsent question. SC hides its window while capturing, but
SC windows can appear in recordings or screen shares. You can use the panel
controls before assigning keyboard shortcuts. To keep an unfinished question,
hide SC and reopen it from the application menu. The running window restores
the draft and keyboard focus. Opening Settings leaves the Question editor and
clears its unsent text. Hiding Settings preserves its own unsaved edits.

### KDE Plasma shortcuts

1. Open **System Settings → Keyboard → Shortcuts**. If SC is missing, choose
   **Add New → Application**, select the **SC** entry in the application list and confirm.
2. Expand **Open Question**. Under **Custom shortcuts**, select **Add** and
   press the keys you want to use. Select **Apply**.
3. Assign keys to other actions as needed. **Question with screenshot** opens
   Question, or sends the focused draft with a screenshot. **Show or hide SC**
   restores the last surface. **Open Settings** opens the shared preferences.

SC lists all seven actions under **Settings → Commands**. Use the same panel
controls on Plasma and Windows to ask a question, read or copy the answer,
and change its appearance. KWin controls window placement on Plasma. Resize
the floating panel from an edge or corner to set a preferred size. SC saves the width
and height in logical pixels in `$XDG_CONFIG_HOME/SC/window-size.plasma.json`
(usually `~/.config/SC/window-size.plasma.json`). Returning from Settings or
restarting SC restores the saved size within the available display area.

### Hyprland bindings

To bind Ctrl+Alt+Space to screen capture and Ctrl+Enter to Question with screenshot,
use the example that matches your Hyprland configuration file.

For `hyprland.lua`:

```lua
hl.bind("CTRL + ALT + space", hl.dsp.exec_cmd("/opt/SC/io.github.ziyadin23.sc --action=capture"))
hl.bind("CTRL + Return", hl.dsp.exec_cmd("/opt/SC/io.github.ziyadin23.sc --action=input-with-screenshot"))
```

For the legacy `hyprland.conf`:

```ini
bind = CTRL ALT, SPACE, exec, /opt/SC/io.github.ziyadin23.sc --action=capture
bind = CTRL, RETURN, exec, /opt/SC/io.github.ziyadin23.sc --action=input-with-screenshot
```

The initial command help, **Settings → Commands**, and the **Keyboard shortcuts**
section of **Settings → Answer & shortcuts** list all seven actions. In **Commands**, select
**Copy command** beside an action, or focus the button with Tab and press Enter
or Space. SC copies the executable path and its action argument, then shows a
confirmation in Settings. Add the keys and binding syntax in Hyprland using the
examples above. Use `--action=input`
to open or focus Question. Use `--action=input-with-screenshot` to open Question
or send your draft with a screenshot if the question field has focus. In
Question, Enter sends text only. The other actions are `capture`, `settings`,
`visibility`, `test` and `exit`. Configure these bindings in Hyprland. Use the native
window controls to move the panel or resize it from an edge or corner. Setup and
Settings open in their own window. Back and Save return to the answer panel.
The floating answer panel fits its contents automatically until you resize it.
SC remembers the last floating size you choose across launches and restores it
after Hide and Show. SC stops taking commands as soon as Exit starts. It allows
up to one second to confirm and save a pending resize. A tiled panel returns to
Hyprland's tiled layout after Settings, even if you opened Settings while the
panel was hidden or a rule floats newly opened windows. If you float the panel
yourself under a tiling rule, Back and Save return it to floating. A size rule
applied when the panel reopens preserves your saved dimensions. Hyprland sets
the size of tiled or fullscreen windows. Question grows a short floating panel
to 180 logical pixels high when space allows. Escape restores the answer size.
Install a newer Linux RPM to update. If Hyprland capture fails on a multi-GPU
or headless setup, try the portal option `screencopy { force_shm = true }`
and restart the Hyprland portal. [Linux capture verification](VERIFICATION.md#linux-port-status)

## Setup and migration

The following setup and shortcut details target **Windows 11 x64**. Windows 10
is outside the support target. The beta.16 installer and portable EXE opened
first-run setup in a standard account on a Windows 11 development VM. A newly
created account and a clean machine without developer tools still need testing. See the
[support matrix](VERIFICATION.md#platform-support).
Linux uses the [controls above](#linux-setup-and-controls).

### Try the offline example

In first-run Setup on Fedora or Windows, select **Try an example** to see
a sample math question and its fixed answer. The example works offline
without an API key. It does not capture the screen, contact a service or
complete setup. Select **Back to setup** or press **Escape** to return to
the same service selection and API key draft.

### Connect a service

Escape closes an open service menu first. With the menu
closed, Escape and Cancel exit setup while it is idle. Setup stays open during
Save so it can finish or show an error.

1. Close any running copy of SC. Choose the installer or portable ZIP for
   your release. Run `SC-Setup-v<version>.exe` to install, or extract the
   portable ZIP and run `SC-v<version>.exe`. The installer creates Desktop and
   Start menu shortcuts for your account and works without administrator rights.
   The ZIP includes the portable EXE and `README.txt`. Both editions include their
   runtime. [Public Windows downloads](../README.md#release-status) · [Build from source](../README.md#build-and-further-documentation)
2. Launch installed SC from its shortcut, or double-click the portable EXE. On first launch, choose your **API service**, enter that service's API key and click **Save**. There is no app password and setup makes no model request or account-access check. SC saves the selected service's default models. Open **Settings → Models & API** to change models, pipeline or keys later. Internet access, model access and any required credits must be available on your selected provider account.
3. On later launches in the same Windows account, the app loads the encrypted key automatically. The saved key and settings are in `%LOCALAPPDATA%\SC\sc.user.key`, protected for that Windows account. SC copies the encrypted key and settings from the old `%LOCALAPPDATA%\ScreenCompanion\screencompanion.user.key` location on its first launch when no SC vault exists; the original is retained. Replacing the EXE on the same PC keeps them. A different Windows account or PC needs its own key setup. Older password-protected `screencompanion.key` files are left untouched; enter the API key once in this version, then reapply any old custom settings you need.
4. Commands appear after setup. Older settings without the help marker show them on startup until an explicit Settings Save persists the marker; loading alone never rewrites the vault. Later launches start hidden with no saved answer. Press **Ctrl+Enter** to open temporary question input, then Enter or **Send** to send text only. While the question field has focus, **Ctrl+Enter** or **Send with screenshot** captures the monitor containing the panel once at send time and includes it with your text. Esc returns to the answer. The typed question determines the task; no screen is captured for a text-only send.

The setup service list opens below **API service** and scrolls within the available space. Use the pointer or press Arrow Down to open it, then use the arrow keys to move, Home or End to reach the first or last service, and Enter to select. An outline marks the active option, and the current selection stays bold. With the pointer over the open first-launch **API service** menu, the wheel scrolls its options and stops at either end. Close the menu to scroll the setup form beneath it.

Press **Tab** or **Shift+Tab** to move through setup. A
pale outline marks keyboard focus on **Show API key**, **Save**, and **Cancel**.
**Show API key** is a switch. Press **Space** on it to toggle key visibility.

The public EXE contains no API key. The app does not request administrator rights. Managed PCs can block unsigned executables; Windows may show a first-launch warning. Keep your API key private. Anyone with access to your signed-in Windows account can use the saved key through the app.

Setup shows an empty or invalid entry next to the API key field. If saving fails, read the message above **Save** and try again with the same key. On Linux, start or unlock your secure keyring before retrying. If Save still fails, restart SC and enter your API key again.

Setup headings and guidance follow the renderer's default font size. Scroll the
setup form to read all guidance in a short window. Save and Cancel sit below
the scrollable content.

SC keeps one running instance per Windows user/session. Opening another copy restores the selected answer, input, or Settings surface, including hidden Settings. If there is no answer yet, it opens question input. The second process exits without re-registering shortcuts. Close the previous version before upgrading so the new EXE becomes the running instance.

The following shortcuts and panel controls apply to the TypeScript beta:

| Shortcut | Action |
| --- | --- |
| **Ctrl+Alt+Space** | Capture the monitor containing the foreground window once and answer the visible question. If there is no suitable foreground window, use the monitor under the mouse pointer. |
| **Ctrl+/** | Hide or restore the selected panel, including Settings and its open color picker or message boxes. Answers and Settings never appear together. Capture works when Settings is hidden; the latest answer appears when you return from Settings. Use the main `/` key. |
| **Ctrl+Alt+T** | Open or close the capture-exclusion test panel. |
| **Ctrl+I** | Open Settings. |
| **Ctrl+Backspace** | Exit the app, including from Settings. |
| **Ctrl+Enter** | Open or focus temporary input; while typing in Question, send text with a fresh screenshot. |

SC uses its icon in setup, Settings, the window,
the tray and the Windows and Linux packages. The tray icon has a badge and a
working tooltip while a request runs.

The tray menu offers Show / Hide, Type a question, Settings, Capture test and Exit. A double-click on the tray icon also shows or hides the selected panel. Settings offers Default, Brief, Explain steps, Translate to English, Summarize, or Custom answer behavior. The saved custom instruction is limited to 2,000 characters. Use the **Keyboard shortcuts** section of **Settings → Answer & shortcuts** to change all six shortcuts: click a field and press the desired key or combination. Click elsewhere or press Tab to stop recording, or use Restore shortcuts. Tab and Shift+Tab move between fields and are not recorded. **Settings → Commands** shows each shortcut as key caps. The current visibility and exit shortcuts remain active even while recording a new shortcut. Windows may reject reserved or occupied combinations; F12 is reserved. A single-key shortcut can interrupt normal typing in other apps.

The compact answer view reveals Capture screen, Question, Copy answer, Settings, Hide and Exit controls on hover or keyboard focus. **Copy answer** copies the displayed answer and briefly shows a check mark and "Answer copied". It is unavailable while the panel shows an error, the capture test or no answer, and it is hidden in panels narrower than 200 pixels, where Ctrl+A and Ctrl+C still copy. With no answer yet, the panel shows the capture and Question shortcuts as key caps. Their reserved row keeps them clear of the answer without moving the text. Question input remains temporary, and the answer has no visible scrollbar. At very small input heights, the previous answer is temporarily hidden to keep the composer usable; it returns when input closes. Hover over it and use the mouse wheel without first clicking. Text can be selected and copied. Move it with **Alt + left drag** anywhere, and resize it by dragging an invisible edge or corner. Hiding the panel or switching its surface ends the current drag; release and press again to move or resize. SC saves the latest size you drag the panel to, including a return to earlier dimensions. On the next launch, SC restores that size within the current panel limits. The file at `%LOCALAPPDATA%\SC\window-size.json` contains only dimensions. The panel shows a thin moving line at its top edge and "Working…", the tray icon indicates a running request, and the last answer remains intact while waiting. Only one request runs at a time. Esc hides the focused answer panel.

Open **Settings → Panel** to set background transparency from 0% (opaque) to 100% (text only), text visibility from 15% to 100%, and font size from 8 to 28 points with sliders. The arrow keys change a slider in steps of one. The answer preview stays at the top of the page while you scroll through these controls. Choose Dark, Light, Midnight, or Forest, or expand **Advanced appearance** for independent text visibility and custom background, text, and button colors. These choices affect the answer panel and its input/button colors. Settings and API-key setup retain a readable dark palette. The preview updates immediately; **Save** applies and encrypts the changes, then returns to the preserved answer. **Back** discards edits and returns. **Restore appearance** selects the neutral dark background at 90% opacity (10% transparency), 100% text visibility, and 11-point text. New setups use these same defaults. Settings and key setup stay opaque. Existing saved appearance is preserved. Missing fields in older files keep their historical defaults, and loading never rewrites the vault. Background adaptation is manual. **Settings → Commands** repeats the shortcut help.

If you open Question while a Settings save is finishing, SC keeps the current surface open. You can reopen Settings and edit a new draft. If Save asks you to wait, try again when the earlier save finishes. The retry keeps the keys and settings you left untouched. Shortcut fields show the latest saved bindings with your edits applied. **Restore shortcuts** sets all six bindings to defaults in the draft. If you leave the service and model settings untouched, the retry uses the service and models saved by the earlier draft. A DeepSeek reasoning suggestion leaves a saved token limit in place. For the same service and answer model, a new pipeline choice applies on Save, including Thorough. The saved choice applies when you leave Request pipeline untouched.

In Settings, a pale outline also marks keyboard focus as you press **Tab** or
**Shift+Tab**.

The label above the API key field names the service for your new key. The field
keeps your edit for that service.
Choose **API service** to select the service for future questions. In a short
Settings window, use the arrow keys on the tabs to reach each page.

If an earlier save changes **Answer mode** while you type in **Custom instruction**,
you can finish typing in that field. The latest saved mode applies unless you
changed it in your draft. If Settings cannot load the latest preferences, choose
**Try loading again**. You can keep editing your draft while it loads. **Save**
becomes available when the latest preferences load. If focus is still on the
retry button, it moves to the page heading and scrolls it into view. Press
**Escape** to use Back.

If another app uses one of your shortcuts when SC starts on Windows, SC reports the failure and uses the default
shortcuts for that session. Your saved shortcuts stay in the settings file, also when you save other settings.
SC tries them again at the next start. If you change a shortcut in Settings, SC saves all six as the page shows them.

Back returns to the answer even if a saved shortcut is occupied. When the saved shortcut becomes available, open Settings and use Back to restore it. If SC cannot restore the saved shortcuts, Answer and Question show the restart message alongside their controls. Open Settings to see the diagnostic code and report ID. If Settings also reports a load or validation error, both messages appear above Save and Back. You can scroll longer messages in a short window. With large text in a short Answer panel, you can read complete lines with the keyboard and with small mouse wheel movements in either direction.

## Application updates

On Fedora, close SC and install the newer RPM with DNF. Use the installation
command in the Fedora setup instructions with the name of the new package.
Reopen **SC** from the application menu. Your saved settings use the same
desktop keyring. [Fedora setup](#linux-setup-and-controls)

The installed Windows edition checks GitHub Releases at startup. Open **Settings → Updates** to
check again, choose **Download update**, then **Restart and install**. Download
progress and failures appear in that page without replacing the last answer.
Installation is blocked while a model request, settings save or color picker is
active. Save Settings edits before restarting; unsaved drafts are temporary.
Closing SC normally does not install a downloaded update automatically.

Installed beta builds can accept newer beta and stable releases. Stable builds
accept stable releases. An update requires a published Electron installer and its
matching metadata. The public beta.4 → beta.6 and beta.6 → beta.16 updates both
passed on Windows 11. [Beta.6 update test](history/verification-0.5-beta-archive.md#public-github-installed-update-2026-11-03) · [Beta.16 update test](history/verification-0.5-beta-archive.md#public-windows-update-from-beta6-to-beta16-2026-11-24)

API keys, model preferences, shortcuts and appearance remain in the same
Windows-account encrypted vault across installation and updates. Uninstalling SC
leaves this existing settings storage intact. To move to another account or PC,
enter your API key again there. The beta.16 installer and portable EXE are
unsigned. Windows or a managed-PC policy can warn about or block either file.

The portable EXE, development builds and key-free previews do not check for or
install updates. Their Updates page explains the installed-version requirement.
For the portable version, close SC before replacing its EXE manually.

## Service and model selection

Settings uses a sidebar for its five categories, switching to horizontal navigation in narrow windows. Save, Back and edit status stay visible while the form scrolls. It groups related controls and reports unsaved changes. Custom instructions appear in Custom answer mode; switching modes retains their draft. **Models & API** keeps the service, key and pipeline together; expand **Advanced model settings** for editable model IDs, DeepSeek reasoning and output-token limits. Request pipeline and DeepSeek reasoning are segmented buttons that show every option. Advanced sections start collapsed; keyboard shortcuts are always visible. A validation error opens the relevant page and section and focuses the affected field. Settings load failures offer a retry. Save applies changes; Back discards them.

Open **Settings → Models & API** to choose OpenAI, Groq, Google Gemini, Mistral, OpenRouter or DeepSeek. Choose an **Answer model** and a **Screen-reading model**, or type their exact model IDs. The screen-reading model must support images and structured JSON. The answer model must support structured JSON and any retained task images; DeepSeek Pro is a text-only answering option. Press **Enter** to keep an unlisted model ID or use the arrow keys to highlight a suggestion before pressing **Enter**. Access, free quotas, and model availability depend on your own provider account. The app contains no shared API keys.

Enter the selected service's API key and click **Save**. The service and model selection apply to subsequent capture and typed requests without restarting. Keys for each service are stored separately inside the encrypted settings file. Switching services restores that service's key; **Back** discards edits. The active model selection persists across restarts. The screenshot pipeline is remembered separately for each service and exact answer-model ID, including after restart. New model IDs start with Thorough. Model drafts for other services are retained only while the Settings window remains open; pipeline edits across models share the same Save/Back draft. Existing settings without these fields keep the previous configuration until saved.

**DeepSeek:** select **DeepSeek**, keep `deepseek-flash` in both model fields, enter a key from your [DeepSeek API account](https://platform.deepseek.com/), and click **Save**. This uses DeepSeek directly rather than OpenRouter and requires DeepSeek API credits. `deepseek-flash` supports screenshot images; `deepseek-v4-pro` does not. DeepSeek requests use the Responses API with schema-based JSON; old settings retain non-thinking mode. DeepSeek’s Responses API is stateless and returns `store: false` in the response. Its API data retention policies still apply. See [vision support](https://api-docs.deepseek.com/guides/vision/), [Responses behavior](https://api-docs.deepseek.com/guides/responses_api/) and [pricing](https://api-docs.deepseek.com/quick_start/pricing/). The historical C# campaign completed seven initial scenarios with six correct primary answers and one failed automatic Thorough diagram answer. A separate fixed-region follow-up passed. Those results do not establish TypeScript answer quality; see [verification limits](VERIFICATION.md#live-providers-and-model-quality).

**Stronger DeepSeek models:** choose `deepseek-v4-pro` in **Answer model** for typed text or Thorough tasks without required images, and keep `deepseek-flash` for screen reading. Pro is not suggested for vision or accepted in Direct. If extracted task images are necessary, SC reports a readable incompatibility before sending them to Pro; it never drops images or switches models automatically. For screenshots in Direct, keep Flash and choose **DeepSeek reasoning → Low, High, or Max**. This controls answering only; extraction stays non-thinking. Off remains the compatibility default. Higher reasoning can increase latency and billed output tokens. When there is no saved or edited budget, selecting a non-Off level suggests **16,000** answer tokens. Adjust **Answer output token limit** from 256 to 32,000 before Save if needed. Reasoning and the visible answer share that budget. Model, reasoning and budget persist together; explicit saved budgets override the process answer limit. These choices do not establish a measured accuracy improvement.

**Request pipeline:** in Models & API, choose **Thorough** (default) or **Direct screenshot** for a compatible model on any supported service. Thorough makes three ordinary calls: locate, extract, answer; there is no separate extraction-verification request. Direct sends the full captured monitor and any typed question straight to the answer model in one call, without extraction, cropping, automatic retry or fallback. The answer model must accept images and structured responses; the screen-reading model is disabled and unused in Direct. Unknown custom model IDs still depend on provider/account support. Typed intent and response modes apply in both paths. Save remembers each model's pipeline and applies the active selection to screenshot requests; Back discards all unsaved edits. Text-only Enter/Send requests bypass screen reading regardless of the screenshot pipeline and use one answering call. Historical Balanced selections and process defaults resolve to Thorough without rewriting settings until Save; old numeric Direct selections keep their meaning.

Saved service/model and pipeline choices take priority over process defaults. See [advanced configuration](PIPELINE.md#process-configuration) for environment variables and their precedence.

OpenAI uses Responses with `store: false`; the new DeepSeek option also uses stateless Responses. The other services use stateless Chat Completions with no conversation history. OpenRouter requests providers supporting all required parameters and disallows routing that permits data collection. This does not guarantee zero retention. The Settings page describes provider data policies; review your account settings before sending sensitive screen content. Groq requests containing more than three task images fail explicitly rather than dropping images.

All six provider adapters have mocked transport coverage. Live answer accuracy for beta.16 still needs testing. See the [live model evidence](VERIFICATION.md#live-providers-and-model-quality) and [beta.16 Windows checks](history/verification-0.5-beta-archive.md#beta16-windows-qualification-2026-11-22). The earlier [beta.7 Windows matrix](history/verification-0.5-beta-archive.md#windows-full-ui-matrix-2026-11-03) and [beta.6 checks](history/verification-0.5-beta-archive.md#beta6-extraction-guidance) describe those builds.

## Installed and portable updates

**Settings → Updates** identifies whether this copy supports in-app updates.
Installed SC checks on startup; **Download update** and **Restart and install**
remain explicit actions. A failed download offers **Retry download**. A completed
download becomes installable only after its local cache work has finished.

Save your Settings changes or use Back to discard them before restarting, then
reopen Updates. Restart is unavailable during an answer, settings write, shortcut
recording or native color dialog. Closing SC normally never installs an update.
If the installer cannot start, close and reopen SC or run the latest setup EXE
manually. Public update discovery requires a published installer release.

Portable copies use manual replacement: close SC before replacing their EXE.
Run the setup EXE to obtain an installed copy with update support. Installing,
upgrading and uninstalling preserve the encrypted settings for your Windows account.

## Diagnose a failure

If an answer fails, the panel shows the error, a diagnostic code and a report ID. `CAPTURE-...` means capture failed before the API request. Codes such as `ANSWER-NETWORK`, `ANSWER-TIMEOUT` or `ANSWER-HTTPFAILURE` identify the stage and failure class; the safe message/log metadata can include the numeric HTTP status.

Choose **Copy diagnostic details** in Answer, in Question, or in the shortcut
recovery message in Settings. You can also use Tab to focus the button and
Enter to activate it. SC copies two lines, one labelled `Code:` and one labelled
`Report ID:`. The copy leaves your question or Settings draft in place.
If the copy fails, choose the button again.

If SC cannot start and shows a startup error window, choose **Copy diagnostic details**
there. On Linux, paste the details before you close the window. If the startup
window fails to open, the system dialog offers the same action. Choose **Close**
or press Esc to exit SC. If an emergency message shows only a report ID, use it
to find the diagnostic code in `diagnostics.log`. If SC could not save the log
or show any window, start SC from a terminal to see the diagnostic code and
report ID. On Fedora, run `io.github.ziyadin23.sc`.

If a text-only send fails, for example because of the connection, a wrong API key or
a used-up quota, reopen **Question**. SC keeps your text.
Edit it if needed, then press **Enter** or choose **Send** to try again.
You can change and save Settings first. The diagnostic code and report ID stay in the panel.
SC keeps the draft only in memory. A successful send clears it.
Press **Esc** in Question or exit SC to discard it.

Stages include `LOCATE`, `CROP`, `EXTRACT`, `ANSWER` and `VALIDATEANSWER`. Stage events share a request ID and record attempts, outcomes, elapsed time and numeric HTTP status. Thorough uses location, extraction and answering; Direct and text-only sends use answering without extraction. Neither structure/crop checks nor canonical-answer validation establish that a model's answer is correct. See the [pipeline reference](PIPELINE.md).

On Windows, open `%LOCALAPPDATA%\SC\diagnostics.log` using Win+R or File Explorer. On Linux, open `$XDG_CONFIG_HOME/SC/diagnostics.log` (normally `~/.config/SC/diagnostics.log`). The app writes `PROCESSSTARTED` during startup, `READY` when initialized and bounded failure/stage/usage entries. Entries contain a UTC timestamp, app version and selected technical metadata such as stage, code, report ID and numeric HTTP status. The log is capped at roughly 64 KB and contains no API key, request or response body, question, screenshot, answer, or raw exception message. If the app cannot write the log, the error still displays a diagnostic code and says the log was not saved.

For support, send the diagnostic code and report ID, the matching log entry, the EXE version, and what you clicked. Do not send your API key. If no window appears, first check the tray icon: the answer panel normally starts hidden after setup.

### Works on a hotspot but fails on university Wi-Fi

This points to the university network path. Browser access to ChatGPT does not establish access to the OpenAI API used by SC. First complete the Wi-Fi sign-in page in a browser, then retry SC. If only campus Wi-Fi fails, ask university IT to check the selected API destination, proxy requirements, and HTTPS inspection. A hotspot is a working alternative.

For OpenAI, SC sends HTTPS POST requests to `https://api.openai.com/v1/responses` over TCP port **443**. Give IT that host/path and the failure time. Other services use `api.groq.com`, `generativelanguage.googleapis.com`, `api.mistral.ai`, or `openrouter.ai`, according to the selected service; DeepSeek uses `https://api.deepseek.com/responses`. Request access only to the service you use.

Run this key-free check in Windows PowerShell on campus Wi-Fi, then on the same PC's hotspot:

```powershell
curl.exe --connect-timeout 10 --max-time 20 --silent --show-error --output NUL --write-out "HTTP %{http_code}\n" https://api.openai.com/v1/models
```

`HTTP 401` is expected without a key and indicates an HTTP authentication response was received; it does not verify model access, account credits, or the screenshot POST route. DNS/connection/certificate errors, a redirect, or a campus block response help IT identify where access fails. Curl can use a different proxy configuration from SC, so also provide SC's diagnostic code and matching log entry. Do not add your API key to the command.

On Windows SC uses WinHTTP automatic proxy settings and standard certificate validation.
On Linux SC resolves the desktop proxy route with Electron and uses curl with the
system TLS trust store. For HTTPS API requests, SC can use Basic proxy credentials
from the process's `https_proxy` setting (`HTTPS_PROXY` is also supported) when
its scheme, host and port match the selected proxy.
Ask IT to check DNS/filtering, outbound HTTPS, proxy authentication, PC date/time,
certificate trust and approved HTTPS-inspection requirements as appropriate to the
failure. Keep certificate validation enabled.

The TypeScript beta uses a 15-second connection setup timeout within the 90-second budget per API call, with DNS/TLS/proxy guidance and detection of redirects, HTML pages and HTTP 407/511. It does not follow API redirects. A network policy blocking the API still requires IT to allow access.

## Privacy

Text-only Enter/Send requests send the typed question without capturing the screen or opening a monitor-selection portal. Ctrl+Enter / Send with screenshot and the capture shortcut each capture one fresh monitor image. Thorough detects a relevant region, crops locally, then extracts text, choices, code and necessary image regions; answering receives structured tasks and isolated visuals, excluding the original monitor image. Explicitly selected Direct sends the full captured monitor straight to the answer model on any compatible service. A configured question region can avoid sending the full monitor even to detection in Thorough; Direct ignores crop settings. Windows capture starts without an extra confirmation; Linux screenshot sends ask for monitor selection through the portal. The app keeps no screenshot, typed-question, answer or conversation history. OpenAI Responses uses `store: false`; DeepSeek uses stateless Responses and the other services use stateless Chat Completions. Provider retention policies still apply. Windows settings are encrypted for the current Windows user; Linux settings require an unlocked secure keyring.

### Recordings and screen shares

On Windows, SC asks the system to leave its windows out of recordings. This is best effort. One 1920 × 1080 Edge whole-monitor VP8 recording omitted the tested beta.16 setup, answer and Settings windows. Other recorder paths still need testing. The Windows tray icon stays visible. Check the saved video or received stream for your recorder. On Linux, SC windows can appear in recordings and screen shares. [Capture-exclusion checks](VERIFICATION.md#capture-exclusion-checks)
