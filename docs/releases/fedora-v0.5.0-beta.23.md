# SC 0.5.0-beta.23 for Fedora

This RPM runs on Fedora 44 x86-64 with KDE Plasma or Hyprland on Wayland.
You can ask a typed question or choose a monitor to share with your AI service.

## Install or update

On Hyprland, set up the repository that provides
`xdg-desktop-portal-hyprland` before installing SC. [Fedora setup and controls](https://github.com/Ziyadin23/ScreenCompanion/blob/e2f72a8595dca132e6d1de73ee1fc6660017e108/docs/USER_GUIDE.md#linux-setup-and-controls)

1. Download `SC-v0.5.0-beta.23-x86_64.rpm` and `SHA256SUMS.txt` into the
   same folder. Close any running copy of SC.
2. From that folder, check the package and install it.

   ```sh
   sha256sum --check --ignore-missing SHA256SUMS.txt
   sudo dnf install ./SC-v0.5.0-beta.23-x86_64.rpm
   ```

3. Open **SC** from the application menu. Choose your service, enter its API
   key and select **Save**. On Plasma, follow the KWallet prompt. Setup saves
   your key locally. Your provider charges for requests under its own plan.
4. Open **Question** and press **Enter** to send text. To include your screen,
   choose **Send with screenshot** and select a monitor in the desktop chooser.
   Cancelling returns you to your draft. [Fedora controls and shortcuts](https://github.com/Ziyadin23/ScreenCompanion/blob/e2f72a8595dca132e6d1de73ee1fc6660017e108/docs/USER_GUIDE.md#linux-setup-and-controls)

## What was tested

On Plasma, the installed package opened the wallet on first save, reopened
the encrypted settings after restart, restored a hidden Question draft and
remembered a manual panel resize. A shortcut assigned in KDE System Settings
opened Question in the running app. The KDE chooser returned the selected
1280 × 900 image from either of two virtual monitors. The test used a local
service with a fixed answer. [Installed package results](https://github.com/Ziyadin23/ScreenCompanion/blob/e2f72a8595dca132e6d1de73ee1fc6660017e108/docs/VERIFICATION.md#kde-plasma-beta23)

DNF upgraded an installed beta.22 to beta.23. SC reopened the existing
GNOME Keyring profile with its saved key and text size. The encrypted
profile and an unrelated file matched their original bytes.

The SC Capture test panel was visible in a saved KDE whole-monitor
recording while the panel was open. Close or hide SC if you do not want
to share its contents. Physical two-monitor capture on Hyprland remains
open. [Issue #14](https://github.com/Ziyadin23/ScreenCompanion/issues/14)

The RPM was built from `c2cdc53`. Its SHA-256 digest is
`f64a20294f5a1b730856c720a92beff0384de40362ca007783366b1e257ff223`.
The public Windows download is beta.16. [Windows release](https://github.com/Ziyadin23/ScreenCompanion/releases/tag/v0.5.0-beta.16)
