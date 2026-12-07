import { setTimeout as delay } from 'node:timers/promises';
import type { AppState, LinuxDesktop, PanelSize, SettingsStore, WindowsPlatform } from '../contracts';
import type { HyprlandPanelPlacement, readHyprlandPanelGeometry, restoreHyprlandPanelPlacement } from '../platform';
import { canResizePanel, isPanelSurface as isPanel } from './controller';
import { autoPanelHeight } from './panel-size';

const afterPanelPaint = 'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))';
const panelPaintTimeout = 1500;

/** The desktop the panel runs on. A Linux desktop other than Plasma follows the Hyprland rules. */
export type PanelDesktop = 'windows' | LinuxDesktop;
/** The display service. The module asks it for the work area and scale of the display under a rectangle. */
export interface PanelScreen {
  getDisplayMatching(rectangle: Electron.Rectangle): Pick<Electron.Display, 'workArea' | 'scaleFactor'>;
}
/** The native bridge calls the panel makes. */
export type PanelBridge = Pick<WindowsPlatform, 'cancelPanelInteraction' | 'setPanelResizeEnabled' | 'setHoverInputHeight'>;
/** Reads and corrects where Hyprland puts the panel. A failed read gives null. A failed restore does nothing. */
export interface HyprlandAdapter {
  /** True inside a Hyprland session. Outside it, a null geometry is final. */
  available(): boolean;
  readGeometry(title: string): ReturnType<typeof readHyprlandPanelGeometry>;
  restorePlacement(address: string, placement: 'tiled' | 'floating', signal: AbortSignal): ReturnType<typeof restoreHyprlandPanelPlacement>;
}
/** What the application gives the panel. */
export interface PanelHost {
  /** True once quit began. Pending work then stops. */
  closing(): boolean;
  /** True once the panel renderer finished loading. Until then the panel stays hidden. */
  ready(): boolean;
  /** Asks the controller to publish its state again. */
  republish(): void;
  /** The controller state, or undefined before the controller exists. */
  state(): AppState | undefined;
  /** Delivers a state to the panel renderer. */
  send(state: AppState): void;
  /** Linux only. Hides the Setup or Settings window as the panel takes a surface back. `returning` is true when the previous surface was one of them. */
  hideDialog(state: AppState, returning: boolean): void;
}
/** Saves the size the user chose and lets a quit wait for it. */
export interface PanelSizePersistence {
  /** Saves a size in physical pixels. */
  save(size: PanelSize): void;
  /** Registers a compositor check that can still produce a size to save. A quit waits for registered checks. */
  track(check: Promise<void>): void;
  /** True while a quit waits for the last size. Checks then finish instead of stopping. */
  draining(): boolean;
}
/** The size that an earlier run saved. It comes from the settings store contract. */
export type SavedPanelSize = NonNullable<Awaited<ReturnType<SettingsStore['loadWindowSize']>>>;
/** The `BrowserWindow` members the module calls. A test can pass a fake that has only these. */
export type PanelWindowHandle = Pick<Electron.BrowserWindow, 'getBounds' | 'getNormalBounds' | 'getContentBounds' | 'getTitle' |
  'getNativeWindowHandle' | 'isVisible' | 'isMaximized' | 'isFullScreen' | 'isMinimized' | 'isDestroyed' | 'show' | 'showInactive' | 'hide' |
  'setBounds' | 'setMinimumSize' | 'setMaximumSize' | 'setResizable'> & {
  /** The three events the module listens for. A narrow signature lets a plain event emitter stand in. */
  on(event: 'resize' | 'maximize' | 'hide', listener: () => void): unknown;
  readonly webContents: Pick<Electron.WebContents, 'executeJavaScript' | 'invalidate'>;
};
export interface PanelWindowDependencies {
  /** The panel window. The module attaches its resize, maximize and hide listeners when it starts. */
  window: PanelWindowHandle;
  screen: PanelScreen;
  desktop: PanelDesktop;
  bridge: PanelBridge;
  hyprland: HyprlandAdapter;
  host: PanelHost;
  persistence: PanelSizePersistence;
  /** The size that an earlier run saved. The module applies it, clamped to the work area, when it starts. */
  savedSize: SavedPanelSize | null;
}
export interface PanelWindow {
  /** The surface the panel last adopted. It starts as 'answer' and only `update` changes it. */
  readonly surface: AppState['surface'];
  /** True while a Hyprland placement check delays hiding the panel for Settings. */
  readonly hiding: boolean;
  /**
   * Sets the geometry, visibility and hover exclusion that one published state needs. Returns a promise only while a hide waits for the compositor.
   * Host calls, in order: on Linux, `host.hideDialog` runs before the panel adopts a new panel surface. `host.send` runs before the window shows or hides.
   * A Setup or Settings state on Linux calls `host.send` first, when the renderer is ready and the panel still shows a panel surface. The panel then hides and the app shows the dialog window.
   */
  update(state: AppState, capturing: boolean): Promise<void> | undefined;
  /** Records the composer height that the native hover exclusion covers while the input surface shows. */
  setComposerHeight(height: number): void;
}

interface LinuxPanelLayout {
  placement: HyprlandPanelPlacement | null;
  hiddenPlacement: HyprlandPanelPlacement | null;
  hideCheck: Promise<void> | null;
  transition: AbortController | null;
  restorePlacement: Exclude<HyprlandPanelPlacement, 'fullscreen'> | null;
  remapBounds: Electron.Rectangle | null;
  mappedSize: Electron.Size | null;
  mapGeometry: ReturnType<typeof readHyprlandPanelGeometry> | null;
  resizeCheck: Promise<void> | null;
}
type HyprlandGeometry = Awaited<ReturnType<typeof readHyprlandPanelGeometry>>;

function sameSize(first: Electron.Size, second: Electron.Size): boolean {
  return first.width === second.width && first.height === second.height;
}
function isNormalPlasmaPanel(panel: PanelWindowHandle): boolean {
  return !panel.isMaximized() && !panel.isFullScreen() && !panel.isMinimized();
}
function refreshLinuxSizeHints(panel: PanelWindowHandle): void {
  panel.setResizable(false);
  panel.setResizable(true);
}
function waitForLinuxPanelPaint(panel: PanelWindowHandle): Promise<void> {
  return new Promise(resolve => {
    const finish = () => { clearTimeout(deadline); resolve(); };
    const deadline = setTimeout(finish, panelPaintTimeout);
    void panel.webContents.executeJavaScript(afterPanelPaint).then(finish, finish);
  });
}

/**
 * Owns the size, place, visibility and size memory of the panel window on Windows, KDE Plasma and Hyprland.
 * All geometry state and compositor waits live here. The application publishes states into it.
 * Creating the module applies the saved size and attaches the window listeners. Create it before the first `update`.
 */
export function createPanelWindow(dependencies: PanelWindowDependencies): PanelWindow {
  const { window, screen, desktop, bridge, hyprland, host, persistence, savedSize } = dependencies;
  const linux = desktop !== 'windows';
  const plasma = desktop === 'plasma';
  let releaseLinuxPanelSize: (() => void) | null = null;
  let panelBounds: Electron.Rectangle | null = null;
  let linuxPreferredPanelBounds: Electron.Rectangle | null = null;
  let surface: AppState['surface'] = 'answer';
  let composerHeight = 96;
  let manualPanelSize = false;
  let applyingWindowGeometry = false;
  let linuxPanelLayout: LinuxPanelLayout | null = null;
  let plasmaPanelMapping: Promise<void> | null = null;
  let measurement = 0;
  let measuredContent = '';
  let resizeOrder = 0;
  let savedResizeOrder = 0;

  function clampBounds(bounds: Electron.Rectangle): Electron.Rectangle {
    const area = screen.getDisplayMatching(bounds).workArea;
    const width = Math.min(Math.max(linux ? 340 : 180, bounds.width), area.width);
    const height = Math.min(Math.max(minimumPanelHeight(), bounds.height), area.height);
    return { width, height, x: Math.max(area.x, Math.min(bounds.x, area.x + area.width - width)), y: Math.max(area.y, Math.min(bounds.y, area.y + area.height - height)) };
  }
  function minimumPanelHeight(): number { return surface === 'input' ? (linux ? 180 : 128) : linux ? 140 : 80; }
  function setLinuxPanelMinimum(panel: PanelWindowHandle): void {
    const area = screen.getDisplayMatching(panel.getBounds()).workArea;
    panel.setMinimumSize(Math.min(340, area.width), Math.min(minimumPanelHeight(), area.height));
  }
  function applyWindowGeometry(change: (target: PanelWindowHandle) => void): void {
    applyingWindowGeometry = true;
    try {
      change(window);
      // Keep the effective size for any resize notification delivered after the update.
      if (isPanel(surface)) panelBounds = window.getBounds();
    } finally { applyingWindowGeometry = false; }
  }
  function hidePanel(rememberPlacement = false): Promise<void> | undefined {
    const panel = window;
    if (linux && panel.isVisible()) {
      const layout = linuxPanelLayout;
      if (!plasma && rememberPlacement && layout && !layout.restorePlacement) {
        // Hyprland can change placement without emitting a resize. Read it while the panel is mapped.
        if (!layout.hideCheck) {
          const check = hyprland.readGeometry(panel.getTitle()).then(geometry => {
            if (host.closing() || linuxPanelLayout !== layout || layout.hideCheck !== check) return;
            layout.hideCheck = null;
            layout.hiddenPlacement = geometry?.placement ?? null;
            hidePanel();
            if (surface === 'settings') host.republish();
          });
          layout.hideCheck = check;
        }
        return layout.hideCheck;
      }
      releaseLinuxPanelSize?.();
      plasmaPanelMapping = null;
      if (layout) {
        layout.hideCheck = null;
        layout.transition?.abort();
        layout.transition = null;
      }
      measuredContent = '';
      measurement++;
    }
    bridge.cancelPanelInteraction(panel.getNativeWindowHandle());
    panel.hide();
  }
  function constrainLinuxPanelSize(panel: PanelWindowHandle, bounds: Electron.Rectangle): void {
    releaseLinuxPanelSize?.();
    // Wayland compositors can apply the requested size as a temporary constraint.
    applyWindowGeometry(target => {
      target.setMinimumSize(bounds.width, bounds.height);
      target.setMaximumSize(bounds.width, bounds.height);
      target.setBounds(bounds);
    });
    const release = () => {
      if (releaseLinuxPanelSize !== release) return;
      releaseLinuxPanelSize = null;
      clearTimeout(deadline);
      if (host.closing() || panel.isDestroyed()) return;
      applyWindowGeometry(target => {
        target.setMaximumSize(0, 0);
        setLinuxPanelMinimum(target);
        // Refresh the mapped Wayland size hints so native drags can resize the panel again.
        refreshLinuxSizeHints(target);
      });
      // Wayland applies the released size hints on a surface commit.
      if (panel.isVisible()) panel.webContents.invalidate();
    };
    const deadline = setTimeout(release, panelPaintTimeout);
    releaseLinuxPanelSize = release;
    panel.webContents.invalidate();
    if (plasma) {
      void waitForLinuxPanelPaint(panel).then(release);
      return;
    }
    void (async () => {
      // A renderer frame can finish before the compositor applies the fixed hints.
      while (releaseLinuxPanelSize === release && !host.closing() && !panel.isDestroyed()) {
        await panel.webContents.executeJavaScript(afterPanelPaint);
        if (releaseLinuxPanelSize !== release || host.closing() || panel.isDestroyed()) return;
        const geometry = await hyprland.readGeometry(panel.getTitle());
        if (geometry && (geometry.placement !== 'floating' || sameSize(bounds, geometry))) break;
      }
      release();
    })().catch(release);
  }
  async function readLinuxMapGeometry(panel: PanelWindowHandle, layout: LinuxPanelLayout) {
    // show() and the first normal-bounds configure can both precede the Wayland map.
    const deadline = performance.now() + panelPaintTimeout;
    while (linuxPanelLayout === layout && layout.transition && !host.closing() && !panel.isDestroyed() && panel.isVisible()) {
      const geometry = await hyprland.readGeometry(panel.getTitle());
      if (geometry || !hyprland.available() || performance.now() >= deadline) return geometry;
      await delay(8);
    }
    return null;
  }
  async function readLinuxPanelLayout(panel: PanelWindowHandle, layout: LinuxPanelLayout) {
    // A fit or restore must wait for any observed native resize to be confirmed.
    while (linuxPanelLayout === layout && !host.closing() && !panel.isDestroyed() && panel.isVisible()) {
      if (layout.resizeCheck) {
        await layout.resizeCheck;
        continue;
      }
      const observed = panelBounds;
      const geometry = await hyprland.readGeometry(panel.getTitle());
      if (observed === panelBounds) return geometry;
    }
    return null;
  }
  async function refreshLinuxPanelLayout(panel: PanelWindowHandle, layout: LinuxPanelLayout): Promise<void> {
    // Fixed size hints on map can cause Hyprland to float a tiled panel.
    layout.transition?.abort();
    const transition = new AbortController();
    layout.transition = transition;
    const isCurrent = () => linuxPanelLayout === layout && layout.transition === transition && !host.closing() &&
      !panel.isDestroyed() && panel.isVisible() && isPanel(surface);
    await waitForLinuxPanelPaint(panel);
    // A Wayland remap can leave the panel absent from the first compositor snapshot.
    let geometry: HyprlandGeometry = null;
    for (let attempt = 0; attempt < 3 && isCurrent(); attempt++) {
      if (attempt) await delay(32);
      if (!isCurrent()) return;
      geometry = await readLinuxPanelLayout(panel, layout);
      if (geometry) break;
    }
    if (!isCurrent()) return;
    const placement = layout.restorePlacement;
    if (placement && geometry && geometry.placement !== 'fullscreen' && geometry.placement !== placement) {
      // A map rule can undo the user's choice when Settings closes.
      layout.placement = geometry.placement;
      await hyprland.restorePlacement(geometry.address, placement, transition.signal);
      if (!isCurrent()) return;
      geometry = await readLinuxPanelLayout(panel, layout);
      if (!isCurrent()) return;
    }
    layout.transition = null;
    layout.restorePlacement = null;
    layout.remapBounds = null;
    layout.mappedSize = null;
    layout.mapGeometry = null;
    panelBounds = panel.getBounds();
    layout.placement = geometry?.placement ?? null;
    if (geometry?.placement !== 'floating') return;
    if (linuxPreferredPanelBounds) {
      const preferred = clampBounds(linuxPreferredPanelBounds);
      if (!sameSize(preferred, geometry) || !sameSize(preferred, panelBounds)) constrainLinuxPanelSize(panel, preferred);
    }
    const state = host.state();
    if (state) measurePanel(state);
  }
  function measurePanel(state: AppState): void {
    if (!host.ready() || !isPanel(state.surface) || manualPanelSize || state.busy) return;
    const layout = linuxPanelLayout;
    if (linux && (!window.isVisible() || (!plasma && (!layout || layout.transition)))) return;
    if (plasma && !isNormalPlasmaPanel(window)) return;
    const content = state.error ? `${state.error.message}\n${state.error.hint}\n${state.error.code}\n${state.error.reportId}` : state.answer;
    const identity = `${state.surface}:${state.appearance.TextSizePoints}:${Boolean(state.shortcutRecovery)}:${content}`;
    if (identity === measuredContent) return;
    measuredContent = identity;
    const revision = ++measurement;
    const area = screen.getDisplayMatching(window.getBounds()).workArea;
    const width = Math.max(180, Math.min(content.length > 180 ? 480 : 420, area.width - 24));
    // Read already-rendered text; never interpolate content into executable code.
    const script = `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    const text = document.querySelector('.answer-text');
    if (!text) { resolve(null); return; }
    const copy = text.cloneNode(true);
    const style = getComputedStyle(text);
    copy.style.font = style.font;
    copy.style.fontSize = style.fontSize;
    copy.style.lineHeight = style.lineHeight;
    copy.style.cssText += ';position:fixed;visibility:hidden;height:auto;max-height:none;overflow:visible;width:${width - 16}px;';
    document.body.appendChild(copy);
    const height = copy.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
    const controlsHeight = document.querySelector('.panel-chrome')?.getBoundingClientRect().height || 0;
    const input = document.querySelector('.question-form');
    const inputStyle = input && getComputedStyle(input);
    const inputHeight = input ? input.getBoundingClientRect().height + parseFloat(inputStyle.marginTop) + parseFloat(inputStyle.marginBottom) : 0;
    copy.remove(); resolve({ height, controlsHeight, inputHeight });
  })))`;
    void window.webContents.executeJavaScript(script).then(async (result: unknown) => {
      const geometry = layout ? await readLinuxPanelLayout(window, layout) : null;
      if (window.isDestroyed() || revision !== measurement || manualPanelSize || state.surface !== surface || !result || typeof result !== 'object' ||
        !('height' in result) || !('controlsHeight' in result) || typeof result.height !== 'number' || !Number.isFinite(result.height) ||
        typeof result.controlsHeight !== 'number' || !Number.isFinite(result.controlsHeight) ||
        !('inputHeight' in result) || typeof result.inputHeight !== 'number' || !Number.isFinite(result.inputHeight)) return;
      if (plasma && !isNormalPlasmaPanel(window)) return;
      if (layout) {
        if (linuxPanelLayout !== layout || !window.isVisible() || layout.transition) return;
        if (geometry) layout.placement = geometry.placement;
        if (geometry?.placement !== 'floating') { measuredContent = ''; return; }
      }
      const old = window.getBounds();
      const frameHeight = linux ? Math.max(0, old.height - window.getContentBounds().height) : 0;
      const nextHeight = autoPanelHeight({ textHeight: result.height, controlsHeight: result.controlsHeight, inputHeight: result.inputHeight,
        frameHeight, workAreaHeight: area.height, minimumHeight: minimumPanelHeight() });
      const bounds = clampBounds({ x: old.x + old.width - width, y: old.y + old.height - nextHeight, width, height: nextHeight });
      if (linux) {
        // A Wayland bounds request alone can resize the renderer while leaving the toplevel unchanged.
        if (!sameSize(bounds, old) || (geometry && !sameSize(bounds, geometry))) constrainLinuxPanelSize(window, bounds);
      } else applyWindowGeometry(target => target.setBounds(bounds));
    }).catch(() => { /* Content measurement failure keeps the usable current bounds. */ });
  }
  function rememberSize(bounds: Electron.Rectangle): void {
    manualPanelSize = true;
    if (linux) linuxPreferredPanelBounds = bounds;
    // Wayland reports the global position as zero, so display matching cannot select the panel's scale.
    const scale = plasma ? 1 : screen.getDisplayMatching(bounds).scaleFactor;
    persistence.save({ Width: Math.round(bounds.width * scale), Height: Math.round(bounds.height * scale) });
  }
  const checkLinuxResize = (panel: PanelWindowHandle, layout: LinuxPanelLayout, bounds: Electron.Rectangle) => {
    const { remapBounds, resizeCheck: previousCheck, transition, restorePlacement } = layout;
    const atRemapBounds = remapBounds && sameSize(bounds, remapBounds) && bounds.x === remapBounds.x && bounds.y === remapBounds.y;
    if (atRemapBounds && !previousCheck) {
      layout.remapBounds = null;
      return;
    }
    const order = ++resizeOrder;
    const title = panel.getTitle();
    const check = (async () => {
      // Start each snapshot while its resize is still visible. Apply placement in observation order for this mapping.
      let geometry = await hyprland.readGeometry(title);
      if (!geometry && order === resizeOrder && !host.closing() && linuxPanelLayout === layout && panel.isVisible()) {
        geometry = await hyprland.readGeometry(title);
      }
      await previousCheck;
      // The old normal bounds can be a real resize after an earlier resize on this mapping.
      if (atRemapBounds && layout.remapBounds === remapBounds) {
        layout.remapBounds = null;
        return;
      }
      const mapped = await layout.mapGeometry;
      if (!geometry || (host.closing() && !persistence.draining()) || panel.isDestroyed()) return;
      const current = !host.closing() && panel.isVisible() && isPanel(surface) ? linuxPanelLayout : null;
      const previousPlacement = layout.placement;
      layout.placement = geometry.placement;
      if (geometry.placement !== 'floating') {
        if (current === layout) measuredContent = '';
        return;
      }
      if (restorePlacement === 'tiled') return;
      // Ignore the size applied on map. A distinct native resize can precede the first paint.
      const mappedSize = layout.mappedSize ?? (mapped?.placement === 'floating' ? mapped : null);
      if (mappedSize && sameSize(bounds, mappedSize)) return;
      if (transition && !previousPlacement && !mapped && !mappedSize) return;
      if (previousPlacement && previousPlacement !== 'floating') {
        // The first floating configure belongs to the mode change. Later resizes have their own snapshots.
        if (current === layout && restorePlacement !== 'floating') void refreshLinuxPanelLayout(panel, layout);
        return;
      }
      if (order <= savedResizeOrder || !sameSize(bounds, geometry)) return;
      layout.remapBounds = null;
      layout.mappedSize = null;
      layout.mapGeometry = null;
      savedResizeOrder = order;
      rememberSize(bounds);
      if (current === layout && transition && layout.transition === transition && sameSize(bounds, panel.getBounds())) {
        transition.abort();
        layout.transition = null;
        layout.restorePlacement = null;
      }
      if (current && current !== layout && !current.transition) void refreshLinuxPanelLayout(panel, current);
    })().catch(() => { /* A failed observation keeps the last confirmed size. */ });
    layout.resizeCheck = check;
    persistence.track(check);
    void check.then(() => {
      if (layout.resizeCheck === check) layout.resizeCheck = null;
    });
  };

  function update(state: AppState, capturing: boolean): Promise<void> | undefined {
    const surfaceChanged = state.surface !== surface;
    if (surfaceChanged) releaseLinuxPanelSize?.();
    if (linux && !isPanel(state.surface)) {
      // Linux shows Setup and Settings in their own window. The panel only hides.
      if (host.ready() && isPanel(surface)) host.send(state);
      surface = state.surface;
      return hidePanel(state.surface === 'settings' && host.ready() && !capturing);
    }
    let linuxPanelNeedsResize = false;
    if (surfaceChanged) {
      const returningToPanel = !isPanel(surface);
      const leavingInput = surface === 'input';
      if (linux) {
        const layout = linuxPanelLayout;
        if (surface === 'settings' && layout && !window.isVisible()) {
          const placement = layout.hiddenPlacement ?? layout.placement;
          if (placement !== 'fullscreen') layout.restorePlacement ??= placement;
        }
        host.hideDialog(state, returningToPanel);
      } else {
        hidePanel();
        if (isPanel(surface)) panelBounds = window.getBounds();
      }
      surface = state.surface;
      if (linux) {
        const bounds = window.getBounds();
        linuxPanelNeedsResize = !sameSize(bounds, clampBounds(linuxPreferredPanelBounds ?? bounds));
        // A minimum change that keeps the bounds can coexist with a native resize.
        if (plasma || linuxPanelNeedsResize) applyWindowGeometry(setLinuxPanelMinimum);
        else {
          setLinuxPanelMinimum(window);
          if (leavingInput && linuxPanelLayout?.placement === 'floating') {
            // Release the input minimum before the next native resize of the answer.
            refreshLinuxSizeHints(window);
            window.webContents.invalidate();
          }
        }
      } else {
        const area = screen.getDisplayMatching(window.getBounds()).workArea;
        applyWindowGeometry(target => {
          const panel = isPanel(surface);
          target.setResizable(panel);
          if (panel) {
            target.setMinimumSize(Math.min(180, area.width), Math.min(minimumPanelHeight(), area.height));
            if (panelBounds) target.setBounds(clampBounds(panelBounds));
          } else {
            const width = Math.min(surface === 'setup' ? 560 : 760, area.width);
            const height = Math.min(surface === 'setup' ? 480 : 680, area.height);
            target.setMinimumSize(Math.min(420, area.width), Math.min(300, area.height));
            target.setBounds({ x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height });
          }
        });
      }
    }
    if (host.ready()) host.send(state);
    if (state.ready) {
      bridge.setPanelResizeEnabled(window.getNativeWindowHandle(), host.ready() && canResizePanel(state, capturing), minimumPanelHeight());
      const scale = screen.getDisplayMatching(window.getBounds()).scaleFactor;
      bridge.setHoverInputHeight(state.surface === 'settings' || state.surface === 'setup'
        ? Math.ceil(window.getBounds().height * scale) : state.surface === 'input' ? Math.ceil(composerHeight * scale) : 0);
    }
    if (capturing || !state.visible || !host.ready()) {
      const hiding = hidePanel(!capturing && !state.visible);
      if (hiding) return hiding;
    } else if (plasma) {
      const panel = window;
      const restoreSize = () => {
        if (linuxPreferredPanelBounds && isNormalPlasmaPanel(panel)) {
          const preferred = clampBounds(linuxPreferredPanelBounds);
          if (!sameSize(preferred, panel.getBounds())) constrainLinuxPanelSize(panel, preferred);
        }
      };
      if (!panel.isVisible()) {
        restoreSize();
        // KWin can deliver the map configure after show() returns.
        const mapping = waitForLinuxPanelPaint(panel);
        plasmaPanelMapping = mapping;
        panel.show();
        void mapping.then(() => {
          if (plasmaPanelMapping !== mapping) return;
          plasmaPanelMapping = null;
          if (!host.closing() && !panel.isDestroyed() && panel.isVisible() && isPanel(surface)) restoreSize();
        });
      } else if (surfaceChanged) {
        restoreSize();
      }
    } else if (linux) {
      if (!window.isVisible()) {
        // Hyprland can initially configure a remapped window at its old normal bounds.
        const remapBounds = window.isMaximized() ? window.getNormalBounds() : null;
        const restorePlacement = linuxPanelLayout?.restorePlacement ?? null;
        linuxPanelLayout = { placement: null, hiddenPlacement: null, hideCheck: null, transition: null, restorePlacement,
          remapBounds, mappedSize: null, mapGeometry: null, resizeCheck: null };
        void refreshLinuxPanelLayout(window, linuxPanelLayout);
        window.show();
        // Sample the compositor's map rule before paint or an interactive resize can change the size.
        linuxPanelLayout.mapGeometry = readLinuxMapGeometry(window, linuxPanelLayout);
        window.webContents.invalidate();
      } else if (linuxPanelLayout) {
        linuxPanelLayout.hideCheck = null;
        if (linuxPanelNeedsResize) void refreshLinuxPanelLayout(window, linuxPanelLayout);
      }
    } else if (!window.isVisible()) {
      if (state.surface === 'input' || state.surface === 'settings' || state.surface === 'setup') window.show();
      else window.showInactive();
    }
    if (!capturing) measurePanel(state);
  }

  if (savedSize) {
    manualPanelSize = true;
    const scale = savedSize.logical ? 1 : screen.getDisplayMatching(window.getBounds()).scaleFactor;
    const bounds = clampBounds({ ...window.getBounds(), width: Math.round(savedSize.Width / scale), height: Math.round(savedSize.Height / scale) });
    window.setBounds(bounds);
    if (linux) linuxPreferredPanelBounds = bounds;
  }
  panelBounds = window.getBounds();
  window.on('hide', () => { if (!host.closing()) bridge.cancelPanelInteraction(window.getNativeWindowHandle()); });
  if (linux) window.on('maximize', () => {
    // On Wayland, Electron enters its maximized state with the first mapped configure,
    // even on a floating panel. Its bounds belong to that configure, before a later resize.
    const layout = linuxPanelLayout;
    if (layout?.mapGeometry && layout.transition) layout.mappedSize ??= window.getBounds();
  });
  window.on('resize', () => {
    if (host.closing() || applyingWindowGeometry || !isPanel(surface)) return;
    const previous = panelBounds;
    const bounds = window.getBounds();
    if (previous && sameSize(bounds, previous)) {
      if (!linux) panelBounds = bounds;
      return;
    }
    panelBounds = bounds;
    if (plasma) {
      if (window.isVisible() && !plasmaPanelMapping && !releaseLinuxPanelSize && isNormalPlasmaPanel(window) &&
          (!linuxPreferredPanelBounds || !sameSize(bounds, linuxPreferredPanelBounds))) rememberSize(bounds);
      return;
    }
    if (!linux) { rememberSize(bounds); return; }
    const layout = linuxPanelLayout;
    if (!layout || !window.isVisible() || releaseLinuxPanelSize) return;
    checkLinuxResize(window, layout, bounds);
  });

  return {
    get surface() { return surface; },
    get hiding() { return Boolean(linuxPanelLayout?.hideCheck); },
    update,
    setComposerHeight(height) {
      composerHeight = height;
      bridge.setHoverInputHeight(Math.ceil(height * screen.getDisplayMatching(window.getBounds()).scaleFactor));
    }
  };
}
