## 1. Runtime and desktop integration

- [x] 1.1 Select the secure storage backend for new and existing Linux profiles. Cover locked storage and desktop changes with regression tests.
- [x] 1.2 Provide Plasma-appropriate window sizing and actions, retain the shared interface and preserve the captured display consent flow.
- [x] 1.3 Package the native portal alternatives and expose the seven SC actions through Plasma shortcut settings. Update the user guide and run focused regressions.

## 2. Installed qualification and handoff

- [x] 2.1 Verify the installed RPM in isolated KDE Plasma with a secure wallet, reusable settings, selected synthetic capture, cancellation and an answer workflow.
- [x] 2.2 Verify Plasma shortcut activation, keyboard and panel behavior, and compare the common desktop controls with Windows.
- [x] 2.3 Run the full portable checks and independent review, verify the Windows and RPM packages, and record the local handoff.

The starting application is beta.22 from the merged main revision `0375bed`. Platform, interface and installed qualification have separate owners. The coordinator owns integration, the issue, verification records and local beta delivery.

The local beta.23 product revision is `c2cdc53`. A first Save uses the session's
Secret Service so KDE can create a wallet. Existing direct KWallet profiles keep
their backend. Regression tests cover shortcut order during setup, native
window size in logical pixels, and preservation of existing vaults.
[Fedora setup](../../../../docs/USER_GUIDE.md#linux-setup-and-controls) · [KDE results](../../../../docs/VERIFICATION.md#kde-plasma-beta23) · [Local handoff](../../../../docs/VERIFICATION.md#beta23-local-handoff)
