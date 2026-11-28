# plasma-desktop Specification

## Purpose
Support SC on Fedora KDE Plasma Wayland with its native services and the shared Windows and Linux question and answer workflow.

## Requirements

### Requirement: Plasma settings storage

SC SHALL protect new Plasma settings with a secure desktop wallet, reopen existing settings using their original secure backend, and preserve ciphertext when the selected backend is unavailable.

#### Scenario: Save and restart on Plasma
- **WHEN** a user saves setup with a secure wallet and restarts SC
- **THEN** SC opens its existing profile and settings without asking for the API key again

#### Scenario: A user switches from Hyprland or locks the wallet
- **WHEN** an existing Linux profile is opened on Plasma
- **THEN** SC retains the encrypted file and either opens it with the original backend or shows a recoverable storage error

### Requirement: Plasma application controls

SC SHALL expose its seven desktop actions through the installed desktop entry and retain its common Answer, Question and Settings controls on Plasma.

#### Scenario: Select and invoke a desktop shortcut
- **WHEN** a user assigns a shortcut to an SC action in Plasma System Settings and presses the binding
- **THEN** the running application performs that action using the existing instance

#### Scenario: Use the panel and dialogs
- **WHEN** a user opens Question, sends a typed request, reads an answer, opens Settings and returns to the panel
- **THEN** the shared interface keeps the selected appearance, keyboard workflow and usable panel size

### Requirement: Plasma capture and package

SC SHALL install on Fedora Plasma with its native portal, request screen sharing through KDE, and restore the interface after a cancelled request.

#### Scenario: Select a display
- **WHEN** a user chooses a display in the KDE screen-sharing dialog
- **THEN** SC receives the selected display’s pixels and completes the configured capture workflow

#### Scenario: Cancel screen sharing
- **WHEN** the user cancels the KDE chooser
- **THEN** SC ends the request, restores a usable panel and sends no capture to the provider
