import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, safeStorage, screen, session, Tray } from 'electron';
import electronUpdater from 'electron-updater';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AppState, DisplayError, SettingsStore, WindowsPlatform } from '../contracts';
import { linuxCommand } from '../contracts/linux-actions';
import { detectLinuxDesktop } from '../contracts/linux-desktop';
import { createLinuxPlatform, createLinuxTransport, createWindowsPlatform, readHyprlandPanelGeometry,
  restoreHyprlandPanelPlacement } from '../platform';
import { createLinuxCryptor, createSettingsStore, selectLinuxPasswordStore, SettingsError, validateSettings } from '../storage';
import { createPipelineRunner, loadPipelineConfiguration, withSavedSettings } from '../pipeline';
import { ApplicationController, isPanelSurface as isPanel } from './controller';
import { createDiagnostics, diagnosticDetails, AppError } from './diagnostics';
import { commandSchema, colorSchema, settingsDraftSchema, settingsSessionSchema, setupRequestSchema, updateActionSchema } from './validation';
import { ApplicationUpdates } from './updates';
import { createPreviewPlatform, createPreviewStore } from './preview';
import { createPortalCapture } from './linux-capture';
import { createPanelWindow, type PanelWindow, type SavedPanelSize } from './panel-window';
import { createTrayImages } from './tray-icon';
import appIconPath from '../../../assets/brand/sc-icon-512.png?asset';
import packageManifest from '../../package.json';

const directory = fileURLToPath(new URL('.', import.meta.url));
const synthetic = process.argv.includes('--synthetic-ui');
const captureTest = process.argv.includes('--capture-test-only');
const linux = process.platform === 'linux';
const linuxDesktop = linux ? detectLinuxDesktop(process.env) : undefined;
const plasma = linuxDesktop === 'plasma';
// On fresh Plasma profiles, Secret Service can ask KDE to create its default wallet.
const preferKWallet = plasma && app.commandLine.getSwitchValue('password-store') === 'kwallet6';
const platformName = linux ? 'linux' : 'windows';
const preview = synthetic || (captureTest && process.platform !== 'win32' && !linux);
const version = packageManifest.version;
const panelSizeQuitTimeout = 1000;
if (process.platform === 'win32') app.setAppUserModelId(packageManifest.build.appId);
const localData = linux ? app.getPath('appData') : process.env.LOCALAPPDATA;
let linuxPasswordStore: ReturnType<typeof selectLinuxPasswordStore> | undefined;
if (linux) {
  app.setDesktopName('io.github.ziyadin23.sc.desktop');
  app.commandLine.appendSwitch('ozone-platform', 'wayland');
  app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer');
  try {
    if (preview || captureTest) linuxPasswordStore = preferKWallet ? 'kwallet6' : 'gnome-libsecret';
    else if (localData) linuxPasswordStore = selectLinuxPasswordStore(localData, preferKWallet);
    if (linuxPasswordStore) app.commandLine.appendSwitch('password-store', linuxPasswordStore);
  } catch { /* Startup reports a settings error after the app acquires the instance lock. */ }
}
const diagnostics = createDiagnostics(preview ? null : localData ? join(localData, 'SC') : null, version);
let controller: ApplicationController | null = null;
let updates: ApplicationUpdates | null = null;
let platform: WindowsPlatform | null = null;
let window: BrowserWindow | null = null;
// boot() creates the panel module before the controller. Controller callbacks and IPC handlers can rely on it.
let panelWindow: PanelWindow | null = null;
let linuxDialog: { window: BrowserWindow; surface: AppState['surface']; ready: boolean } | null = null;
let tray: Tray | null = null;
let trayIcons: ReturnType<typeof createTrayImages> | undefined;
let closing = false;
let startupFailureShowing = false;
let waitingForPanelSize = false;
const panelSizeLifetime = new AbortController();
const pendingLinuxResizes = new Set<Promise<void>>();
let panelSizeWrite: Promise<boolean> | null = null;
let readyToShow = false;
let lastCaptureProtection: AppState['captureProtection'] = 'Failed';
let activationPending = false;
let captureLinux: (() => Promise<import('../contracts').CapturedFrame>) | undefined;

function trayImage(working: boolean): Electron.NativeImage {
  trayIcons ??= createTrayImages(nativeImage.createFromPath(appIconPath));
  return working ? trayIcons.working : trayIcons.idle;
}
function activeWindow(): BrowserWindow | null {
  // A window event can arrive before boot() creates the panel module. The panel then still shows its first surface.
  const surface = panelWindow?.surface ?? 'answer';
  if (!linux || isPanel(surface)) return window;
  if (panelWindow!.hiding) return null;
  return linuxDialog?.surface === surface ? linuxDialog.window : null;
}
function createWindow(options: Electron.BrowserWindowConstructorOptions, startup = false): BrowserWindow {
  const target = new BrowserWindow({ title: 'SC', icon: appIconPath, show: false, frame: linux, transparent: true, maximizable: false,
    fullscreenable: false, alwaysOnTop: true, skipTaskbar: !linux, hasShadow: linux,
    webPreferences: { preload: join(directory, '../preload/index.cjs'), partition: 'sc-ephemeral', sandbox: true,
      contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false }, ...options });
  target.setMenu(null);
  if (!linux) target.setContentProtection(true);
  target.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  target.webContents.on('will-navigate', event => event.preventDefault());
  if (startup) return target;
  target.on('close', event => {
    if (closing) return;
    event.preventDefault();
    if (target === activeWindow()) void controller?.command({ type: 'toggleVisibility' });
  });
  target.on('blur', () => { if (target === activeWindow()) void controller?.onWindowBlur(); });
  return target;
}
function loadRenderer(target: BrowserWindow, role?: 'panel' | 'dialog' | 'startup'): Promise<void> {
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL);
    if (role) url.searchParams.set('window-role', role);
    return target.loadURL(url.href);
  }
  return target.loadFile(join(directory, '../renderer/index.html'), role ? { query: { 'window-role': role } } : undefined);
}
function showLinuxDialog(state: AppState, capturing: boolean): void {
  if (readyToShow && state.visible && !capturing && linuxDialog?.surface !== state.surface && window) {
    // Wayland can keep a toplevel's previous size after a resize request.
    // Give Setup and Settings their own toplevel so the panel keeps its geometry.
    linuxDialog?.window.destroy();
    const area = screen.getDisplayMatching(window.getBounds()).workArea;
    const target = createWindow({
      title: state.surface === 'setup' ? 'SC Setup' : 'SC Settings',
      width: Math.min(state.surface === 'setup' ? 560 : 760, area.width),
      height: Math.min(state.surface === 'setup' ? 480 : 680, area.height),
      resizable: false
    });
    target.on('page-title-updated', event => event.preventDefault());
    const dialog = { window: target, surface: state.surface, ready: false };
    linuxDialog = dialog;
    target.webContents.once('did-finish-load', () => {
      if (closing || linuxDialog !== dialog || target.isDestroyed()) return;
      dialog.ready = true;
      if (panelWindow!.surface === dialog.surface) controller?.publish();
    });
    void loadRenderer(target, 'dialog').catch(error => { if (linuxDialog === dialog) startupFailure(error); });
  }
  if (linuxDialog?.surface !== state.surface || !linuxDialog.ready) return;
  linuxDialog.window.webContents.send('sc:state', state);
  if (capturing || !state.visible) linuxDialog.window.hide();
  else if (!linuxDialog.window.isVisible()) linuxDialog.window.show();
}
function startPanelWindow(target: BrowserWindow, bridge: WindowsPlatform, store: SettingsStore, savedSize: SavedPanelSize | null): PanelWindow {
  return createPanelWindow({ window: target, screen, desktop: linuxDesktop ?? 'windows', bridge,
    // Each helper is looked up when it runs, so a replaced export takes effect.
    hyprland: { available: () => Boolean(process.env.HYPRLAND_INSTANCE_SIGNATURE), readGeometry: title => readHyprlandPanelGeometry(title),
      restorePlacement: (address, placement, signal) => restoreHyprlandPanelPlacement(address, placement, signal) },
    host: { closing: () => closing, ready: () => readyToShow, republish: () => { controller?.publish(); }, state: () => controller?.getState(),
      send: state => { window?.webContents.send('sc:state', state); },
      hideDialog: (state, returning) => {
        linuxDialog?.window.hide();
        if (linuxDialog?.ready && returning) linuxDialog.window.webContents.send('sc:state', { ...state, visible: false });
      } },
    persistence: {
      save: size => {
        const write = store.saveWindowSize(size);
        panelSizeWrite = write;
        const clear = () => { if (panelSizeWrite === write) panelSizeWrite = null; };
        void write.then(clear, clear);
      },
      track: check => { pendingLinuxResizes.add(check); void check.then(() => { pendingLinuxResizes.delete(check); }); },
      draining: () => waitingForPanelSize
    }, savedSize });
}
function publish(state: AppState, capturing: boolean): Promise<void> | undefined {
  if (closing || !window || window.isDestroyed()) return;
  if (!capturing && state.visible && !preview && platform) {
    const protection = platform.protectWindow(window.getNativeWindowHandle());
    if (protection !== state.captureProtection) {
      controller?.setCaptureProtection(protection);
      return;
    }
  }
  tray?.setImage(trayImage(state.busy));
  tray?.setToolTip(state.busy ? 'SC — Working…' : 'SC');
  const hiding = panelWindow!.update(state, capturing);
  if (linux && !isPanel(state.surface)) {
    // A pending hide keeps the dialog hidden. The module publishes again once the panel is hidden.
    if (!hiding) showLinuxDialog(state, capturing);
    return;
  }
  return hiding;
}
function trustedUrl(url: string): boolean {
  const development = process.env.ELECTRON_RENDERER_URL;
  try { return !app.isPackaged && development ? url.startsWith(new URL(development).origin + '/') : url.startsWith('file:') && fileURLToPath(url).split('?')[0] === resolve(directory, '../renderer/index.html'); }
  catch { return false; }
}
function trustedSender(event: Electron.IpcMainInvokeEvent, readState: boolean): void {
  const target = readState && event.sender === window?.webContents ? window : activeWindow();
  if (!target || event.sender !== target.webContents || event.senderFrame !== target.webContents.mainFrame) throw new Error('Untrusted application frame.');
  if (!trustedUrl(event.senderFrame.url)) throw new Error('Untrusted application origin.');
}
async function copyVerified(text: string): Promise<'copied'> {
  await clipboard.writeText(text);
  // Native writes can fail without throwing. Compare locally and discard the readback.
  if (await clipboard.readText() !== text) throw new Error('The text was not copied.');
  return 'copied';
}
function copyDiagnosticDetails(report: DisplayError): Promise<'copied'> { return copyVerified(diagnosticDetails(report)); }
function bindIpc(): void {
  const handlers: Record<string, (value?: unknown) => unknown> = {
    getState: () => controller!.getState(),
    setup: value => controller!.setup(setupRequestSchema.parse(value)),
    command: value => {
      const command = commandSchema.parse(value);
      if (command.type === 'copyDiagnostic') {
        const state = controller!.getState();
        const target = activeWindow();
        const report = command.surface === 'settings' ? state.shortcutRecovery : state.error;
        if (!state.visible || !target?.isVisible() || !target.isFocused() || command.surface !== state.surface || report?.reportId !== command.reportId)
          throw new Error('The displayed diagnostic is unavailable.');
        return copyDiagnosticDetails(report);
      }
      if (command.type === 'copyAnswer') {
        const answer = controller!.copyableAnswer();
        const target = activeWindow();
        if (answer === null || !target?.isVisible() || !target.isFocused()) throw new Error('The displayed answer is unavailable.');
        return copyVerified(answer);
      }
      if (command.type !== 'copyLinuxCommand') return controller!.command(command);
      if (!linux || panelWindow!.surface !== 'settings' || !activeWindow()?.isFocused()) throw new Error('Linux Settings is not focused.');
      return clipboard.writeText(linuxCommand(command.action)).then(() => 'copied');
    },
    getSettingsDraft: () => controller!.getSettingsDraft(),
    saveSettings: value => controller!.saveSettings(settingsDraftSchema.parse(value)),
    discardSettings: value => controller!.discardSettings(settingsSessionSchema.parse(value)),
    chooseColor: value => controller!.chooseColor(colorSchema.parse(value)),
    update: value => updates!.action(updateActionSchema.parse(value))
  };
  for (const [name, handler] of Object.entries(handlers)) ipcMain.handle(`sc:${name}`, async (event, value: unknown) => {
    trustedSender(event, name === 'getState');
    if (closing && name !== 'getState') return;
    try { return await handler(value); }
    catch (error) { if (error instanceof AppError) throw new Error(error.message); throw new Error('SC could not complete this action. Check the settings and try again.'); }
  });
}
async function boot(): Promise<void> {
  if (process.platform !== 'win32' && !linux) throw new AppError('UNSUPPORTED', 'SC supports Windows and Fedora Wayland with KDE Plasma or Hyprland.');
  platform = preview ? createPreviewPlatform() : linux ? createLinuxPlatform({
    app: { requestSingleInstanceLock: () => app.requestSingleInstanceLock(), on: (_name, listener) => { app.on('second-instance', listener); },
      removeListener: (_name, listener) => { app.removeListener('second-instance', listener); } },
    argv: process.argv, capture: async () => { if (!captureLinux) throw new Error('Capture is not ready.'); return captureLinux(); },
    imageFromBuffer: value => nativeImage.createFromBuffer(value), cryptor: createLinuxCryptor(safeStorage, linuxPasswordStore),
    transport: createLinuxTransport(url => session.defaultSession.resolveProxy(url))
  }) : createWindowsPlatform({ nativePath: app.isPackaged ? join(process.resourcesPath, 'native/sc_windows.node') : resolve(directory, '../../native/build/Release/sc_windows.node') });
  if (!await platform.acquireInstance(() => { if (controller) controller.restore(); else activationPending = true; })) { app.quit(); return; }
  if (closing) return;
  if (linux && !preview && !captureTest && localData &&
      (!linuxPasswordStore || selectLinuxPasswordStore(localData, preferKWallet) !== linuxPasswordStore)) throw new SettingsError();
  platform.startCaptureProtection(); diagnostics.event('PROCESSSTARTED');
  const store: SettingsStore = preview || captureTest ? createPreviewStore() : createSettingsStore(platform, localData ?? (() => { throw new AppError('PROFILEMISSING', 'The local application settings directory is unavailable.'); })(), { platform: platformName, linuxPasswordStore, logicalWindowSize: plasma, windowSizeSignal: panelSizeLifetime.signal });
  const area = screen.getPrimaryDisplay().workArea;
  window = createWindow({ width: 420, height: 180, x: area.x + Math.max(12, area.width - 500), y: area.y + Math.max(12, area.height - 240),
    resizable: true, minWidth: linux ? 340 : 180, minHeight: linux ? 140 : 80 });
  lastCaptureProtection = preview ? 'Failed' : platform.protectWindow(window.getNativeWindowHandle());
  const savedSize = await store.loadWindowSize();
  if (closing) return;
  panelWindow = startPanelWindow(window, platform, store, savedSize);
  const config = loadPipelineConfiguration(preview || captureTest ? {} : undefined);
  controller = new ApplicationController({ platform, store, pipeline: createPipelineRunner({ transport: platform, cropper: platform }),
    diagnostics, configuration: settings => withSavedSettings(config, settings), defaultPipelineMode: config.mode,
    validateSettings: settings => validateSettings(settings, platformName), version,
    executableDirectory: dirname(process.execPath), platformName, ...(linuxDesktop ? { linuxDesktop } : {}),
    mode: synthetic ? 'synthetic' : captureTest ? 'captureTest' : 'production',
    host: { publish, panelHandle: () => window!.getNativeWindowHandle(), scroll: delta => { window?.webContents.send('sc:scroll', delta); }, exit: () => app.quit(),
      activate: () => {
        const target = activeWindow();
        if (!closing && target && readyToShow && (target === window || linuxDialog?.ready)) { target.show(); target.focus(); }
      },
      isFocused: () => activeWindow()?.isFocused() ?? false,
      inputAction: (submitScreenshot) => { window?.webContents.send('sc:input-action', submitScreenshot); },
      inputHeight: (height) => { panelWindow!.setComposerHeight(height); } } });
  updates = new ApplicationUpdates({
    client: !linux && app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR && !preview && !captureTest ? electronUpdater.autoUpdater : null,
    version, diagnostics, publish: state => controller?.setUpdateState(state), canInstall: () => controller?.canInstallUpdate() ?? false
  });
  controller.setUpdateState(updates.getState());
  controller.setCaptureProtection(lastCaptureProtection); bindIpc();
  if (linux && !preview) {
    captureLinux = createPortalCapture({ contents: window.webContents, trustedUrl });
  } else {
    window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    window.webContents.session.setPermissionCheckHandler(() => false);
  }
  try {
    tray = new Tray(trayImage(false)); tray.setToolTip('SC');
    tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show / Hide', click: () => controller?.onAction('visibility') },
    { label: 'Type a question', click: () => controller?.onAction('input') },
    { label: 'Settings', click: () => controller?.onAction('settings') },
    { label: 'Capture test (best effort exclusion)', click: () => controller?.onAction('test') },
    { type: 'separator' }, { label: 'Exit', click: () => app.quit() }
    ]));
    tray.on('double-click', () => controller?.onAction('visibility'));
  } catch (error) { if (!linux) throw error; tray = null; }
  window.webContents.once('did-finish-load', () => {
    if (closing) return;
    readyToShow = true;
    controller?.publish();
  });
  await loadRenderer(window, linux ? 'panel' : undefined);
  if (closing) return;
  await controller.initialize();
  if (closing) return;
  if (activationPending) { activationPending = false; controller.restore(); }
  void updates.action('check');
}
async function showLinuxStartupFailure(title: string, report: DisplayError): Promise<void> {
  // Wayland requires an input serial from the Chromium window that owns the clipboard.
  const target = createWindow({ title, width: 480, height: 300, transparent: false, alwaysOnTop: false }, true);
  const closed = new Promise<void>(resolve => target.once('closed', resolve));
  function checkFrame(event: Electron.IpcMainInvokeEvent) {
    if (event.sender !== target.webContents || event.senderFrame !== target.webContents.mainFrame || !trustedUrl(event.senderFrame.url))
      throw new Error('Untrusted startup frame.');
  }
  target.webContents.ipc.handle('sc:getStartupReport', event => { checkFrame(event); return report; });
  target.webContents.ipc.handle('sc:command', (event, value: unknown) => {
    checkFrame(event);
    const command = commandSchema.parse(value);
    if (command.type === 'exit') { target.close(); return; }
    if (closing || command.type !== 'copyDiagnostic' || command.surface !== 'startup' || command.reportId !== report.reportId ||
        !target.isVisible() || !target.isFocused()) throw new Error('The displayed diagnostic is unavailable.');
    return copyDiagnosticDetails(report);
  });
  const rendererGone = new Promise<never>((_resolve, reject) => {
    target.webContents.once('render-process-gone', () => reject(new Error('SC could not load the startup window.')));
  });
  try {
    await Promise.race([loadRenderer(target, 'startup'), rendererGone]);
    if (!closing && !target.isDestroyed()) target.show();
    await Promise.race([closed, rendererGone]);
  } catch (error) {
    if (!target.isDestroyed()) target.destroy();
    if (!closing) throw error;
  }
}
function copyLinuxStartupDetails(details: string): Promise<void> {
  // The native dialog cannot give Chromium a Wayland input serial. Let wl-copy own the selection.
  return new Promise((resolve, reject) => {
    const writer = spawn('/usr/bin/wl-copy', ['--type', 'text/plain;charset=utf-8'], {
      stdio: ['pipe', 'ignore', 'ignore'], timeout: 3_000, killSignal: 'SIGKILL'
    });
    writer.once('error', reject);
    writer.once('close', code => {
      if (code === 0) resolve();
      else reject(new Error('Could not write to the Wayland clipboard.'));
    });
    writer.stdin.once('error', reject);
    writer.stdin.end(details);
  });
}
async function startupFailure(error: unknown): Promise<void> {
  // Quitting can destroy the renderer while its startup load is still pending.
  if (closing || startupFailureShowing) return;
  startupFailureShowing = true;
  const keyring = linuxPasswordStore === 'kwallet6' ? 'KWallet' : 'the original Secret Service keyring';
  const recovery = plasma || linuxPasswordStore === 'kwallet6' ? `Unlock ${keyring} and restart SC. If the vault was created in another session, reopen SC there with its original keyring.`
    : 'Unlock or install a secure Linux keyring, then restart SC.';
  const report = diagnostics.failure('Startup', linux && error instanceof SettingsError ? new AppError('KEYRING', `SC could not open its settings. ${recovery} Existing settings were retained.`) : error);
  // Protected native setup is unavailable if initialization itself failed. Keep output content-free.
  console.error(`${report.code} / ${report.reportId}: ${report.message}`);
  try {
    if ((process.platform === 'win32' || linux) && !synthetic) {
      const title = 'SC could not start';
      const details = diagnosticDetails(report);
      if (linux) {
        try {
          await showLinuxStartupFailure(title, report);
          return;
        } catch { /* The native dialog can still show the diagnostic. */ }
      }
      let feedback = '';
      try {
        while (!closing) {
          const options: Electron.MessageBoxOptions = { title, type: 'error', message: report.message,
            detail: feedback ? `${details}\n\n${feedback}` : details,
            buttons: ['Copy diagnostic details', 'Close'], defaultId: 0, cancelId: 1, noLink: true };
          // On Windows the capture-protection hook covers the application's UI thread.
          const response = dialog.showMessageBoxSync(options);
          if (response !== 0 || closing) break;
          try {
            if (linux) await copyLinuxStartupDetails(details);
            else await copyDiagnosticDetails(report);
            feedback = 'Diagnostic details copied.';
          } catch { feedback = 'Could not copy. Try again.'; }
        }
      } catch {
        if (closing) return;
        const recovery = report.logSaved
          ? `Report ID: ${report.reportId}\nThe diagnostic code is in the matching diagnostics.log entry.`
          : `Report ID: ${report.reportId}\nSC could not save the log. Run SC from a terminal to see the diagnostic code.`;
        try { dialog.showErrorBox(title, `${report.message}\n\n${recovery}`); }
        catch { /* The diagnostic is already on standard error. */ }
      }
    }
  } finally { process.exitCode = 1; app.quit(); }
}
app.on('window-all-closed', () => {});
app.on('before-quit', event => {
  if (waitingForPanelSize) { event.preventDefault(); return; }
  const drainPanelSize = !closing && (pendingLinuxResizes.size > 0 || panelSizeWrite !== null);
  if (!closing) {
    closing = true;
    updates?.dispose(); controller?.beginShutdown();
  }
  if (drainPanelSize) {
    event.preventDefault();
    waitingForPanelSize = true;
    const finish = () => {
      if (!waitingForPanelSize) return;
      waitingForPanelSize = false;
      clearTimeout(deadline);
      app.quit();
    };
    const deadline = setTimeout(() => { panelSizeLifetime.abort(); finish(); }, panelSizeQuitTimeout);
    // Allow pending snapshots to enqueue writes before waiting for the store's serialized writes.
    void Promise.allSettled(pendingLinuxResizes).then(() => panelSizeWrite).then(finish, finish);
    return;
  }
  const releaseInstance = () => { if (controller) controller.dispose(); else platform?.dispose(); };
  // A timed-out write may still be revoking its temporary file. Keep ownership until it settles or the process ends.
  if (panelSizeWrite) void panelSizeWrite.then(releaseInstance, releaseInstance);
  else releaseInstance();
  tray?.destroy(); tray = null;
});
void app.whenReady().then(boot).catch(startupFailure);
