SC v{{VERSION}} (Portable Windows 11 x64)
=========================================

SC answers on-screen and typed questions in a compact desktop panel.
This portable package runs on Windows 11 x64 without an installer.

Quick start
-----------
1. Extract this ZIP archive to a folder on your computer.
2. Run SC-v{{VERSION}}.exe.
3. Choose an API service (OpenAI, Groq, Google Gemini, Mistral, OpenRouter or DeepSeek).
4. Enter your API key and select Save. Saving makes no model request.

Default shortcuts
-----------------
- Ctrl+Alt+Space : Capture the foreground monitor and answer.
- Ctrl+Enter     : Open Question. While typing, send text with a fresh screenshot.
- Enter          : Send typed text without a screenshot.
- Ctrl+/         : Hide or show the panel or Settings.
- Ctrl+I         : Open Settings.
- Ctrl+Alt+T     : Open or close the capture-exclusion test panel.
- Ctrl+Backspace : Exit SC.

To see your current keys and the panel controls, open Settings and select Commands.

Troubleshooting
---------------
Windows shows a warning, or SC does not run:
  Windows can show a warning the first time you run SC.
  A managed PC can block an unsigned EXE. Ask your IT team if this happens.

No window opens:
  After setup is complete, later launches start hidden.
  Double-click the SC tray icon or press Ctrl+/ to show SC.
  You can also run SC-v{{VERSION}}.exe again. This shows the copy that is already running.

A shortcut does not work:
  Another app can use the same keys. Close that app and restart SC.
  To change the keys, right-click the SC tray icon and select Settings.
  Open Answer & shortcuts, set the new keys and select Save.

SC shows "SC could not start":
  If the message is about keyboard shortcuts, another app uses the same keys.
  Close that app and start SC again.

An answer fails:
  Check your API key in Settings, under Models & API.
  Check your internet connection. If your Wi-Fi has a sign-in page, complete it in a browser.
  Check that your API account has access to the model and enough credits. Then try again.

SC asks for your API key again:
  SC saves settings for one Windows account on one PC.
  Enter your key again on a different account or PC.

The problem continues:
  If the error has a Copy diagnostic details button, select it. SC copies a code and a report ID.
  To open the log, press Win+R and enter %LOCALAPPDATA%\SC\diagnostics.log.
  The log does not contain your API key, questions, screenshots or answers.
  Report the problem at the address below. Include the code, the report ID, the matching
  log entry, the SC version and what you selected.
  GitHub issues are public. Do not include your API key or private content.

Updates
-------
The portable edition does not include an automatic updater.
To upgrade manually, close SC, download the newer portable package, and replace SC-v{{VERSION}}.exe.
Your encrypted settings stay in your Windows user profile.

Releases and documentation
--------------------------
This file describes SC v{{VERSION}}.
The online user guide describes the newest version. It can differ from v{{VERSION}}.
If they differ, follow this file. The start of the online guide links to the guides
for public Windows releases.

- Releases: https://github.com/Ziyadin23/ScreenCompanion/releases
- User guide: https://github.com/Ziyadin23/ScreenCompanion/blob/main/docs/USER_GUIDE.md
- Report a problem: https://github.com/Ziyadin23/ScreenCompanion/issues
