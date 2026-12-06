import { EventEmitter } from 'node:events';
import { setImmediate as macrotask, setTimeout as sleep } from 'node:timers/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../../src/contracts';
import { createPanelWindow, type PanelDesktop, type PanelWindowHandle, type SavedPanelSize } from '../../src/main/panel-window';
import { controllerFixture } from './controller-fixture';

// These tests drive the panel module through its interface. The window, screen, native bridge and
// Hyprland adapter are fakes, so no Electron, desktop or compositor is involved. The production entry
// point keeps its own end-to-end coverage in panel-resize.test.ts.
type Rect = Electron.Rectangle;
type Placement = 'floating' | 'tiled' | 'fullscreen';
const baseState = controllerFixture().controller.getState();
const measured = (height: number) => ({ height, controlsHeight: 20, inputHeight: 0 });
const unbounded = { width: Infinity, height: Infinity };

class FakeWindow extends EventEmitter implements PanelWindowHandle {
  readonly handle = Buffer.alloc(8, 7);
  bounds: Rect = { x: 100, y: 100, width: 420, height: 180 };
  minimum = { width: 0, height: 0 };
  maximum = { ...unbounded };
  /** The size the fake compositor last accepted. With `deferConfigure` it falls behind `bounds`. */
  compositor: Electron.Size = { width: 420, height: 180 };
  deferConfigure = false;
  /** The height of the window frame. Content bounds are this much shorter than the window. */
  frame = 0;
  visible = false;
  maximized = false;
  minimized = false;
  fullscreen = false;
  destroyed = false;
  /** The calls the module made, in order. User actions do not appear. */
  readonly log: string[] = [];
  /** Measurement scripts the page has not answered yet. A test answers each with numbers. */
  readonly measurements: Array<{ script: string; resolve: (value: unknown) => void }> = [];
  /** Every paint wait first waits for this promise. */
  paintGate: Promise<void> = Promise.resolve();
  readonly webContents = {
    executeJavaScript: async (script: string): Promise<unknown> => {
      if (script.includes('getBoundingClientRect')) return new Promise(resolve => { this.measurements.push({ script, resolve }); });
      await this.paintGate;
      await macrotask();
    },
    invalidate: () => { this.log.push('invalidate'); }
  };
  getBounds(): Rect { return { ...this.bounds }; }
  getNormalBounds(): Rect { return { ...this.bounds }; }
  getContentBounds(): Rect { return { ...this.bounds, height: this.bounds.height - this.frame }; }
  getNativeWindowHandle() { return this.handle; }
  getTitle() { return 'SC'; }
  isVisible() { return this.visible; }
  isMaximized() { return this.maximized; }
  isFullScreen() { return this.fullscreen; }
  isMinimized() { return this.minimized; }
  isDestroyed() { return this.destroyed; }
  show() { this.visible = true; this.log.push('show'); }
  showInactive() { this.visible = true; this.log.push('showInactive'); }
  hide() { this.visible = false; this.log.push('hide'); }
  setResizable(resizable: boolean) { this.log.push(`setResizable ${resizable}`); }
  setMinimumSize(width: number, height: number) {
    this.minimum = { width, height };
    this.log.push(`setMinimumSize ${width}x${height}`);
    this.apply(this.bounds, !this.deferConfigure);
  }
  setMaximumSize(width: number, height: number) {
    this.maximum = { width: width || Infinity, height: height || Infinity };
    this.log.push(`setMaximumSize ${width}x${height}`);
    this.apply(this.bounds, !this.deferConfigure);
  }
  setBounds(bounds: Rect) {
    this.log.push(`setBounds ${bounds.width}x${bounds.height}@${bounds.x},${bounds.y}`);
    this.apply(bounds, !this.deferConfigure);
  }
  /** The user drags an edge. The compositor accepts the new size at once. */
  userResize(size: Electron.Size) { this.apply({ ...this.bounds, ...size }, true); }
  /** The user drags the window by its body. Electron reports no resize. */
  move(position: { x: number; y: number }) { this.bounds = { ...this.bounds, ...position }; }
  /** The compositor configures the window. Electron has not reported a resize yet. */
  configure(size: Electron.Size) { this.bounds = { ...this.bounds, ...size }; this.confirm(); }
  /** The window reports a new size that the compositor has not accepted. */
  lateConfigure(size: Electron.Size) { this.apply({ ...this.bounds, ...size }, false); }
  /** The compositor accepts the size the window has now. */
  confirm() { this.compositor = { width: this.bounds.width, height: this.bounds.height }; }
  private apply(bounds: Rect, acknowledge: boolean) {
    const { width, height } = this.bounds;
    this.bounds = { ...bounds, width: Math.min(this.maximum.width, Math.max(this.minimum.width, bounds.width)),
      height: Math.min(this.maximum.height, Math.max(this.minimum.height, bounds.height)) };
    if (acknowledge) this.confirm();
    if (this.bounds.width !== width || this.bounds.height !== height) this.emit('resize');
  }
}

interface RigOptions {
  desktop: PanelDesktop; savedSize?: SavedPanelSize | null; scaleFactor?: number; ready?: boolean; workArea?: Rect; bounds?: Rect;
}
const rigs: Array<{ closing: boolean; window: FakeWindow }> = [];
function createRig({ desktop, savedSize = null, scaleFactor = 1, ready = true, workArea = { x: 0, y: 0, width: 900, height: 700 }, bounds }: RigOptions) {
  const window = new FakeWindow();
  if (bounds) window.bounds = bounds;
  const state = { window, scaleFactor, workArea, ready, closing: false, draining: false, placement: 'floating' as Placement,
    /** False when no Hyprland instance runs. */
    session: true,
    /** False when the compositor does not know the panel, so every Hyprland read answers null. */
    known: true,
    /** The next Hyprland read takes its snapshot at once and waits for this promise before it answers. */
    nextRead: null as Promise<void> | null, current: undefined as AppState | undefined };
  const screen = { getDisplayMatching: vi.fn(() => ({ workArea: state.workArea, scaleFactor: state.scaleFactor })) };
  const bridge = { cancelPanelInteraction: vi.fn(), setPanelResizeEnabled: vi.fn(), setHoverInputHeight: vi.fn() };
  const hyprland = {
    available: vi.fn(() => state.session),
    readGeometry: vi.fn(async (): Promise<(Electron.Size & { address: string; placement: Placement }) | null> => {
      const snapshot = state.known ? { ...window.compositor, address: '0x1', placement: state.placement } : null;
      const gate = state.nextRead;
      state.nextRead = null;
      await gate;
      return snapshot;
    }),
    // The compositor does what the panel asks.
    restorePlacement: vi.fn(async (_address: string, placement: 'tiled' | 'floating', _signal: AbortSignal) => { state.placement = placement; })
  };
  const host = {
    closing: vi.fn(() => state.closing), ready: vi.fn(() => state.ready), republish: vi.fn(), state: vi.fn(() => state.current),
    send: vi.fn(() => { window.log.push('send'); }), hideDialog: vi.fn()
  };
  const persistence = { save: vi.fn(), track: vi.fn(), draining: vi.fn(() => state.draining) };
  const panel = createPanelWindow({ window, screen, desktop, bridge, hyprland, host, persistence, savedSize });
  const rig = Object.assign(state, { panel, screen, bridge, hyprland, host, persistence });
  rigs.push(rig);
  return rig;
}
type Rig = ReturnType<typeof createRig>;

function stateWith(overrides: Partial<AppState>): AppState {
  return { ...structuredClone(baseState), surface: 'answer', visible: true, ready: true, answer: 'An answer', ...overrides };
}
function publish(rig: Rig, overrides: Partial<AppState> = {}, capturing = false) {
  rig.current = stateWith(overrides);
  return rig.panel.update(rig.current, capturing);
}
function pageAnswer(rig: Rig, index: number, result: unknown) {
  const request = rig.window.measurements[index];
  if (!request) throw new Error(`The page has no measurement request ${index}.`);
  request.resolve(result);
}
async function settle(turns = 8) {
  for (let turn = 0; turn < turns; turn++) await macrotask();
}
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}
function setBoundsCalls(rig: Rig) { return rig.window.log.filter(entry => entry.startsWith('setBounds')); }
/** A floating Hyprland panel that finished its first map and asked the page to measure. */
async function fittedRig() {
  const rig = createRig({ desktop: 'hyprland' });
  publish(rig);
  await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
  return rig;
}

afterEach(() => {
  vi.useRealTimers();
  // End every wait the module still holds, so a late timer cannot touch the next case.
  for (const rig of rigs.splice(0)) { rig.closing = true; rig.window.destroyed = true; }
});

describe('minimum sizes and bounds', () => {
  it.each([
    ['windows', 'answer', 80], ['windows', 'captureTest', 80], ['windows', 'input', 128],
    ['plasma', 'answer', 140], ['plasma', 'captureTest', 140], ['plasma', 'input', 180],
    ['hyprland', 'answer', 140], ['hyprland', 'input', 180],
    ['other', 'answer', 140], ['other', 'input', 180]
  ] as const)('%s keeps the %s surface at least %i high', (desktop, surface, minimum) => {
    const rig = createRig({ desktop, ready: false });
    publish(rig, { surface });
    expect(rig.bridge.setPanelResizeEnabled).toHaveBeenLastCalledWith(rig.window.handle, false, minimum);
    if (surface === 'input') expect(rig.window.log).toContain(`setMinimumSize ${desktop === 'windows' ? 180 : 340}x${minimum}`);
  });

  const restored: Array<{ desktop: PanelDesktop; saved: SavedPanelSize; bounds?: Rect; expected: Rect }> = [
    { desktop: 'windows', saved: { Width: 5000, Height: 5000 }, expected: { x: 0, y: 0, width: 900, height: 700 } },
    { desktop: 'windows', saved: { Width: 10, Height: 10 }, expected: { x: 100, y: 100, width: 180, height: 80 } },
    { desktop: 'plasma', saved: { Width: 10, Height: 10, logical: true }, expected: { x: 100, y: 100, width: 340, height: 140 } },
    { desktop: 'hyprland', saved: { Width: 10, Height: 10 }, expected: { x: 100, y: 100, width: 340, height: 140 } },
    { desktop: 'windows', saved: { Width: 400, Height: 300 }, bounds: { x: 800, y: 600, width: 420, height: 180 },
      expected: { x: 500, y: 400, width: 400, height: 300 } }
  ];
  it.each(restored)('restores a saved $saved.Width x $saved.Height size on $desktop inside the work area', ({ desktop, saved, bounds, expected }) => {
    const rig = createRig({ desktop, savedSize: saved, bounds });
    expect(rig.window.bounds).toEqual(expected);
    // The module attaches its resize listener after it restores the size, so the restore is not a user resize.
    expect(rig.persistence.save).not.toHaveBeenCalled();
  });

  it.each([
    { desktop: 'windows', saved: { Width: 660, Height: 300 }, scaleFactor: 1.5, size: { width: 440, height: 200 } },
    { desktop: 'plasma', saved: { Width: 660, Height: 300, logical: true }, scaleFactor: 1.5, size: { width: 660, height: 300 } },
    { desktop: 'hyprland', saved: { Width: 800, Height: 400 }, scaleFactor: 2, size: { width: 400, height: 200 } }
  ] as const)('converts a saved size on $desktop at scale $scaleFactor', ({ desktop, saved, scaleFactor, size }) => {
    expect(createRig({ desktop, savedSize: saved, scaleFactor }).window.bounds).toMatchObject(size);
  });

  it('stops fitting the panel to its answer after it restores a saved size', () => {
    const fitted = createRig({ desktop: 'windows' });
    publish(fitted);
    expect(fitted.window.measurements).toHaveLength(1);
    const restoredRig = createRig({ desktop: 'windows', savedSize: { Width: 500, Height: 250 } });
    publish(restoredRig);
    expect(restoredRig.window.measurements).toHaveLength(0);
  });

  it('saves a user resize in the unit of the saved file', async () => {
    const windows = createRig({ desktop: 'windows', scaleFactor: 1.25 });
    publish(windows);
    windows.window.userResize({ width: 500, height: 252 });
    expect(windows.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 625, Height: 315 });
    // Plasma reports logical sizes and the saved file keeps them.
    const plasma = createRig({ desktop: 'plasma', scaleFactor: 1.25 });
    publish(plasma);
    await settle();
    plasma.window.userResize({ width: 500, height: 252 });
    expect(plasma.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 500, Height: 252 });
  });

  it('ignores a resize event that leaves the size as it was', () => {
    const rig = createRig({ desktop: 'windows' });
    rig.window.emit('resize');
    expect(rig.persistence.save).not.toHaveBeenCalled();
    const restoredRig = createRig({ desktop: 'windows', savedSize: { Width: 500, Height: 250 } });
    restoredRig.window.emit('resize');
    expect(restoredRig.persistence.save).not.toHaveBeenCalled();
  });
});

describe('the Windows surface switch', () => {
  it('moves the panel to a centered dialog and back to the size the user chose', () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    expect(rig.window.log).toEqual(['send', 'showInactive']);
    expect(rig.bridge.setPanelResizeEnabled).toHaveBeenLastCalledWith(rig.window.handle, true, 80);
    rig.window.userResize({ width: 500, height: 260 });
    expect(rig.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 500, Height: 260 });

    rig.window.log.length = 0;
    publish(rig, { surface: 'settings' });
    expect(rig.panel.surface).toBe('settings');
    expect(rig.window.log).toEqual(['hide', 'setResizable false', 'setMinimumSize 420x300', 'setBounds 760x680@70,10', 'send', 'show']);
    expect(rig.bridge.setPanelResizeEnabled).toHaveBeenLastCalledWith(rig.window.handle, false, 80);
    expect(rig.bridge.setHoverInputHeight).toHaveBeenLastCalledWith(680);

    rig.window.log.length = 0;
    publish(rig, { surface: 'answer' });
    expect(rig.panel.surface).toBe('answer');
    expect(rig.window.log).toEqual(['hide', 'setResizable true', 'setMinimumSize 180x80', 'setBounds 500x260@100,100', 'send', 'showInactive']);
    expect(rig.window.bounds).toEqual({ x: 100, y: 100, width: 500, height: 260 });
    // Geometry the module applies itself is not a user resize.
    expect(rig.persistence.save).toHaveBeenCalledOnce();
    expect(rig.hyprland.readGeometry).not.toHaveBeenCalled();
  });

  it('returns the panel to the place where the user moved it', () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    rig.window.move({ x: 300, y: 250 });
    publish(rig, { surface: 'settings' });
    publish(rig, { surface: 'answer' });
    expect(rig.window.bounds).toEqual({ x: 300, y: 250, width: 420, height: 180 });
  });

  it.each([
    ['setup', { x: 170, y: 110, width: 560, height: 480 }],
    ['settings', { x: 70, y: 10, width: 760, height: 680 }]
  ] as const)('sizes the %s dialog for the work area', (surface, bounds) => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig, { surface });
    expect(rig.window.bounds).toEqual(bounds);
    const small = createRig({ desktop: 'windows', workArea: { x: 10, y: 20, width: 500, height: 400 } });
    publish(small, { surface });
    expect(small.window.bounds).toEqual({ x: 10, y: 20, width: 500, height: 400 });
    expect(small.window.minimum).toEqual({ width: 420, height: 300 });
  });

  it('brings a panel position back inside a work area that shrank while the dialog was open', () => {
    const rig = createRig({ desktop: 'windows', bounds: { x: 800, y: 600, width: 420, height: 180 } });
    publish(rig);
    publish(rig, { surface: 'settings' });
    rig.workArea = { x: 0, y: 0, width: 640, height: 480 };
    publish(rig, { surface: 'answer' });
    expect(rig.window.bounds).toEqual({ x: 220, y: 300, width: 420, height: 180 });
  });

  it('delivers the state before it shows or hides the window', () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    publish(rig, { visible: false });
    expect(rig.window.log).toEqual(['send', 'showInactive', 'send', 'hide']);
    expect(rig.window.visible).toBe(false);
  });

  it('keeps the panel hidden until the renderer is ready and while a capture runs', () => {
    const rig = createRig({ desktop: 'windows', ready: false });
    publish(rig);
    expect(rig.window.visible).toBe(false);
    expect(rig.host.send).not.toHaveBeenCalled();
    expect(rig.window.measurements).toHaveLength(0);
    rig.ready = true;
    publish(rig);
    expect(rig.window.visible).toBe(true);
    publish(rig, {}, true);
    expect(rig.window.visible).toBe(false);
    expect(rig.bridge.setPanelResizeEnabled).toHaveBeenLastCalledWith(rig.window.handle, false, 80);
    expect(rig.window.measurements).toHaveLength(1);
  });
});

describe('native bridge calls', () => {
  it('cancels native panel interaction whenever the window hides, unless the app quits', () => {
    const rig = createRig({ desktop: 'windows' });
    rig.window.emit('hide');
    expect(rig.bridge.cancelPanelInteraction).toHaveBeenCalledExactlyOnceWith(rig.window.handle);
    rig.closing = true;
    rig.window.emit('hide');
    expect(rig.bridge.cancelPanelInteraction).toHaveBeenCalledOnce();
  });

  it('keeps the hover exclusion in step with the composer height and the display scale', () => {
    const rig = createRig({ desktop: 'windows', scaleFactor: 1.25 });
    // Until the page reports a height, the composer counts as 96 px.
    publish(rig, { surface: 'input' });
    expect(rig.bridge.setHoverInputHeight).toHaveBeenLastCalledWith(120);
    rig.panel.setComposerHeight(97);
    expect(rig.bridge.setHoverInputHeight).toHaveBeenLastCalledWith(122);
    publish(rig, { surface: 'input' });
    expect(rig.bridge.setHoverInputHeight).toHaveBeenLastCalledWith(122);
    publish(rig, { surface: 'answer' });
    expect(rig.bridge.setHoverInputHeight).toHaveBeenLastCalledWith(0);
    publish(rig, { surface: 'settings' });
    expect(rig.bridge.setHoverInputHeight).toHaveBeenLastCalledWith(Math.ceil(rig.window.bounds.height * 1.25));
  });
});

describe('Setup and Settings surfaces', () => {
  it.each(['plasma', 'hyprland'] as const)('tells the app on %s to hide its dialog window when the panel takes a surface back', desktop => {
    const rig = createRig({ desktop });
    const surfaces: string[] = [];
    rig.host.hideDialog.mockImplementation(() => { surfaces.push(rig.panel.surface); });
    publish(rig, { surface: 'settings' });
    expect(rig.host.hideDialog).not.toHaveBeenCalled();
    publish(rig, { surface: 'answer' });
    publish(rig, { surface: 'input' });
    expect(rig.host.hideDialog.mock.calls).toEqual([
      [expect.objectContaining({ surface: 'answer' }), true], [expect.objectContaining({ surface: 'input' }), false]
    ]);
    // The hook runs before the panel adopts the new surface, so the app still sees the old one.
    expect(surfaces).toEqual(['settings', 'answer']);
  });

  it('has no dialog window to hide on Windows', () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig, { surface: 'settings' });
    publish(rig, { surface: 'answer' });
    expect(rig.host.hideDialog).not.toHaveBeenCalled();
  });

  it.each(['plasma', 'hyprland'] as const)('lets %s show Setup and Settings in their own window: the panel only hides', desktop => {
    const rig = createRig({ desktop });
    publish(rig);
    expect(rig.window.visible).toBe(true);
    const nativeCalls = rig.bridge.setPanelResizeEnabled.mock.calls.length;
    const surfaces: string[] = [];
    rig.host.send.mockImplementation(() => { surfaces.push(rig.panel.surface); });
    const settings = publish(rig, { surface: 'settings' });
    expect(rig.panel.surface).toBe('settings');
    // The panel renderer sees the surface leave before the panel adopts it and hides.
    expect(rig.host.send).toHaveBeenLastCalledWith(expect.objectContaining({ surface: 'settings' }));
    expect(surfaces).toEqual(['answer']);
    expect(rig.bridge.setPanelResizeEnabled).toHaveBeenCalledTimes(nativeCalls);
    if (desktop === 'plasma') {
      expect(settings).toBeUndefined();
      expect(rig.window.visible).toBe(false);
    }
  });

  it('sends nothing to the panel renderer before it is ready or after a dialog surface replaced the panel', () => {
    const early = createRig({ desktop: 'plasma', ready: false });
    publish(early, { surface: 'settings' });
    expect(early.host.send).not.toHaveBeenCalled();
    const hop = createRig({ desktop: 'plasma' });
    publish(hop, { surface: 'settings' });
    publish(hop, { surface: 'setup' });
    expect(hop.host.send).toHaveBeenCalledOnce();
  });

  it('holds the Hyprland hide for the placement check only for Settings, and not during a capture', async () => {
    const settings = await fittedRig();
    expect(publish(settings, { surface: 'settings' })).toBeInstanceOf(Promise);
    expect(settings.window.visible).toBe(true);
    const setup = await fittedRig();
    expect(publish(setup, { surface: 'setup' })).toBeUndefined();
    expect(setup.window.visible).toBe(false);
    const capturing = await fittedRig();
    expect(publish(capturing, { surface: 'settings' }, true)).toBeUndefined();
    expect(capturing.window.visible).toBe(false);
  });
});

describe('measuring the answer', () => {
  it('fits the panel to its answer from the bottom right and does not save that size', async () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig, { answer: 'A short answer' });
    pageAnswer(rig, 0, measured(100));
    await vi.waitFor(() => expect(rig.window.bounds).toEqual({ x: 100, y: 160, width: 420, height: 120 }));
    expect(setBoundsCalls(rig)).toEqual(['setBounds 420x120@100,160']);
    expect(rig.persistence.save).not.toHaveBeenCalled();
  });

  it('puts the answer in the page script as a number, never as code', () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig, { answer: 'PRIVATE ${answer} `text` \'quote\'' });
    publish(rig, { answer: 'x'.repeat(200) });
    const [short, long] = rig.window.measurements.map(request => request.script);
    expect(short).toContain('.answer-text');
    expect(short).toContain('width:404px;');
    expect(short).not.toContain('PRIVATE');
    expect(long).toContain('width:464px;');
    expect(long).not.toContain('xxxx');
  });

  it.each([
    { chars: 180, area: 900, width: 404 }, { chars: 181, area: 900, width: 464 },
    { chars: 10, area: 300, width: 260 }, { chars: 10, area: 150, width: 164 }
  ])('asks the page to lay a $chars character answer out $width px wide in a work area $area px wide', ({ chars, area, width }) => {
    const rig = createRig({ desktop: 'windows', workArea: { x: 0, y: 0, width: area, height: 700 } });
    publish(rig, { answer: 'x'.repeat(chars) });
    expect(rig.window.measurements[0]?.script).toContain(`width:${width}px;`);
  });

  it('measures the error report when the panel shows one', () => {
    const rig = createRig({ desktop: 'windows' });
    const error = { message: 'It failed', hint: 'Try later', code: 'E1', reportId: 'abc123', logSaved: true };
    publish(rig, { answer: 'Old answer' });
    publish(rig, { answer: 'Old answer', error });
    expect(rig.window.measurements).toHaveLength(2);
    publish(rig, { answer: 'Old answer', error });
    expect(rig.window.measurements).toHaveLength(2);
  });

  it('ignores a result that a newer measurement replaced', async () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig, { answer: 'First answer' });
    publish(rig, { answer: 'Second answer' });
    pageAnswer(rig, 0, measured(300));
    await settle();
    expect(rig.window.bounds).toEqual({ x: 100, y: 100, width: 420, height: 180 });
    pageAnswer(rig, 1, measured(100));
    await vi.waitFor(() => expect(rig.window.bounds.height).toBe(120));
  });

  it('ignores a result after the user resized the panel', async () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    rig.window.userResize({ width: 500, height: 260 });
    pageAnswer(rig, 0, measured(100));
    await settle();
    expect(rig.window.bounds).toMatchObject({ width: 500, height: 260 });
    expect(rig.window.log).toEqual(['send', 'showInactive']);
    // After a manual size the panel no longer asks the page to measure.
    publish(rig, { answer: 'Another answer' });
    expect(rig.window.measurements).toHaveLength(1);
  });

  it('ignores a result after the surface changed', async () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    publish(rig, { surface: 'settings' });
    const dialog = rig.window.getBounds();
    pageAnswer(rig, 0, measured(100));
    await settle();
    expect(rig.window.getBounds()).toEqual(dialog);
  });

  it('ignores a result after the window is destroyed', async () => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    rig.window.destroyed = true;
    pageAnswer(rig, 0, measured(100));
    await settle();
    expect(rig.window.log).toEqual(['send', 'showInactive']);
  });

  it.each([
    ['nothing', null], ['undefined', undefined], ['text', 'wide'], ['an empty object', {}],
    ['no height', { controlsHeight: 20, inputHeight: 0 }],
    ['a height that is not a number', { height: '100', controlsHeight: 20, inputHeight: 0 }],
    ['a height that is not a finite number', { height: Number.NaN, controlsHeight: 20, inputHeight: 0 }],
    ['an infinite height', { height: Infinity, controlsHeight: 20, inputHeight: 0 }],
    ['no controls height', { height: 100, inputHeight: 0 }],
    ['controls that are not a number', { height: 100, controlsHeight: '20', inputHeight: 0 }],
    ['controls that are not finite', { height: 100, controlsHeight: Infinity, inputHeight: 0 }],
    ['controls that are NaN', { height: 100, controlsHeight: Number.NaN, inputHeight: 0 }],
    ['no input height', { height: 100, controlsHeight: 20 }],
    ['an input height that is not a number', { height: 100, controlsHeight: 20, inputHeight: '0' }],
    ['an input height that is not finite', { height: 100, controlsHeight: 20, inputHeight: Infinity }]
  ])('ignores a page result with %s', async (_name, result) => {
    const rig = createRig({ desktop: 'windows' });
    publish(rig);
    pageAnswer(rig, 0, result);
    await settle();
    expect(rig.window.log).toEqual(['send', 'showInactive']);
  });

  it('measures only when the panel can show the answer', () => {
    const busy = createRig({ desktop: 'windows' });
    publish(busy, { busy: true });
    publish(busy, { surface: 'settings' });
    expect(busy.window.measurements).toHaveLength(0);
    const capturing = createRig({ desktop: 'windows' });
    publish(capturing, {}, true);
    expect(capturing.window.measurements).toHaveLength(0);
  });

  it('forgets the measured answer when a Linux panel hides, so the next show measures again', async () => {
    const rig = createRig({ desktop: 'plasma' });
    publish(rig);
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    publish(rig, { visible: false });
    pageAnswer(rig, 0, measured(300));
    await settle();
    expect(setBoundsCalls(rig)).toEqual([]);
    publish(rig);
    expect(rig.window.measurements).toHaveLength(2);
  });

  it.each([
    ['hyprland', 'setBounds 420x290@100,0'], ['plasma', 'setBounds 420x290@100,0'], ['windows', 'setBounds 420x260@100,20']
  ] as const)('on %s, a 240 px answer and a 30 px window frame make the call %s', async (desktop, call) => {
    const rig = createRig({ desktop });
    publish(rig);
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    rig.window.frame = 30;
    pageAnswer(rig, 0, measured(240));
    // A Linux window includes its frame in the fitted height. A Windows panel has no frame.
    await vi.waitFor(() => expect(setBoundsCalls(rig)).toEqual([call]));
  });
});

describe('Plasma', () => {
  it('saves a resize only after KWin maps the window and only while it is a normal window', async () => {
    const rig = createRig({ desktop: 'plasma' });
    const mapped = deferred();
    rig.window.paintGate = mapped.promise;
    publish(rig);
    expect(rig.window.visible).toBe(true);
    rig.window.userResize({ width: 480, height: 200 });
    expect(rig.persistence.save).not.toHaveBeenCalled();
    mapped.resolve();
    await settle();
    rig.window.userResize({ width: 500, height: 220 });
    expect(rig.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 500, Height: 220 });
    for (const mode of ['maximized', 'fullscreen', 'minimized'] as const) {
      rig.window[mode] = true;
      rig.window.userResize({ width: 900, height: 700 });
      rig.window[mode] = false;
      rig.window.userResize({ width: 500, height: 220 });
    }
    expect(rig.persistence.save).toHaveBeenCalledOnce();
    expect(rig.hyprland.readGeometry).not.toHaveBeenCalled();
  });

  it('puts the saved size back after a map that changed it', async () => {
    const rig = createRig({ desktop: 'plasma', savedSize: { Width: 530, Height: 240, logical: true } });
    const mapped = deferred();
    rig.window.paintGate = mapped.promise;
    publish(rig);
    rig.window.userResize({ width: 420, height: 180 });
    mapped.resolve();
    await vi.waitFor(() => expect(rig.window.bounds).toMatchObject({ width: 530, height: 240 }));
    expect(rig.persistence.save).not.toHaveBeenCalled();
  });

  it('holds a fitted size for one paint without asking Hyprland, then releases it', async () => {
    const rig = createRig({ desktop: 'plasma' });
    publish(rig);
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    const painted = deferred();
    rig.window.paintGate = painted.promise;
    pageAnswer(rig, 0, measured(240));
    await vi.waitFor(() => expect(rig.window.maximum).toEqual({ width: 420, height: 260 }));
    await settle();
    expect(rig.window.maximum).toEqual({ width: 420, height: 260 });
    painted.resolve();
    await vi.waitFor(() => expect(rig.window.maximum).toEqual(unbounded));
    expect(rig.window.minimum).toEqual({ width: 340, height: 140 });
    expect(rig.hyprland.readGeometry).not.toHaveBeenCalled();
    expect(rig.persistence.save).not.toHaveBeenCalled();
  });

  it('hides for Settings at once and never queries Hyprland', () => {
    const rig = createRig({ desktop: 'plasma' });
    publish(rig);
    expect(publish(rig, { surface: 'settings' })).toBeUndefined();
    expect(rig.panel.hiding).toBe(false);
    expect(rig.window.visible).toBe(false);
    expect(rig.hyprland.readGeometry).not.toHaveBeenCalled();
  });

  it('asks for the saved size before it shows the window', () => {
    const rig = createRig({ desktop: 'plasma', savedSize: { Width: 530, Height: 240, logical: true } });
    rig.window.configure({ width: 420, height: 180 });
    rig.window.log.length = 0;
    publish(rig);
    expect(rig.window.log).toEqual(['send', 'setMinimumSize 530x240', 'setMaximumSize 530x240', 'setBounds 530x240@100,100', 'invalidate', 'show']);
  });

  it('puts the saved size back when the surface changes, and only then', async () => {
    const rig = createRig({ desktop: 'plasma', savedSize: { Width: 530, Height: 240, logical: true } });
    publish(rig);
    await settle();
    rig.window.log.length = 0;
    rig.window.configure({ width: 420, height: 180 });
    publish(rig, { surface: 'input' });
    expect(rig.window.log).toEqual(['setMinimumSize 340x180', 'send', 'setMinimumSize 530x240', 'setMaximumSize 530x240', 'setBounds 530x240@100,100', 'invalidate']);
    await settle();
    rig.window.log.length = 0;
    rig.window.configure({ width: 420, height: 180 });
    publish(rig, { surface: 'input', answer: 'Another answer' });
    expect(setBoundsCalls(rig)).toEqual([]);
  });

  it('lets go of a held fit when it hides', async () => {
    const rig = createRig({ desktop: 'plasma' });
    publish(rig);
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    rig.window.paintGate = deferred().promise;
    pageAnswer(rig, 0, measured(240));
    await vi.waitFor(() => expect(rig.window.maximum).toEqual({ width: 420, height: 260 }));
    publish(rig, { visible: false });
    expect(rig.window.maximum).toEqual(unbounded);
  });

  it.each(['maximized', 'fullscreen', 'minimized'] as const)('does not fit a window that is %s', async mode => {
    const early = createRig({ desktop: 'plasma' });
    early.window[mode] = true;
    publish(early);
    expect(early.window.measurements).toHaveLength(0);
    const late = createRig({ desktop: 'plasma' });
    publish(late);
    await vi.waitFor(() => expect(late.window.measurements).toHaveLength(1));
    late.window[mode] = true;
    pageAnswer(late, 0, measured(240));
    await settle();
    expect(setBoundsCalls(late)).toEqual([]);
  });

  it('does not put the saved size back after the app began to quit', async () => {
    const rig = createRig({ desktop: 'plasma', savedSize: { Width: 530, Height: 240, logical: true } });
    const mapped = deferred();
    rig.window.paintGate = mapped.promise;
    publish(rig);
    rig.window.userResize({ width: 420, height: 180 });
    rig.closing = true;
    rig.window.log.length = 0;
    mapped.resolve();
    await settle();
    expect(rig.window.log).toEqual([]);
  });
});

describe('the Hyprland size constraint', () => {
  it('holds the fitted size until the compositor accepts it, then releases the size hints', async () => {
    const rig = await fittedRig();
    expect(rig.window.log).toEqual(['send', 'show', 'invalidate']);
    rig.window.deferConfigure = true;
    pageAnswer(rig, 0, measured(240));
    await vi.waitFor(() => expect(rig.window.maximum).toEqual({ width: 420, height: 260 }));
    expect(rig.window.bounds).toMatchObject({ width: 420, height: 260 });
    // The compositor still reports the old size, so the constraint stays.
    await settle();
    expect(rig.window.maximum).toEqual({ width: 420, height: 260 });
    expect(rig.window.compositor).toEqual({ width: 420, height: 180 });

    rig.window.confirm();
    await vi.waitFor(() => expect(rig.window.maximum).toEqual(unbounded));
    expect(rig.window.minimum).toEqual({ width: 340, height: 140 });
    expect(rig.window.log.slice(rig.window.log.indexOf('setMinimumSize 420x260'))).toEqual([
      'setMinimumSize 420x260', 'setMaximumSize 420x260', 'setBounds 420x260@100,20', 'invalidate',
      'setMaximumSize 0x0', 'setMinimumSize 340x140', 'setResizable false', 'setResizable true', 'invalidate'
    ]);
    // The fit and its release are not user resizes.
    expect(rig.persistence.save).not.toHaveBeenCalled();
  });

  it('releases the constraint at the paint deadline when the compositor never answers', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const rig = createRig({ desktop: 'hyprland' });
    publish(rig);
    await settle();
    expect(rig.window.measurements).toHaveLength(1);
    rig.window.deferConfigure = true;
    pageAnswer(rig, 0, measured(240));
    await settle();
    expect(rig.window.maximum).toEqual({ width: 420, height: 260 });
    vi.advanceTimersByTime(1499);
    expect(rig.window.maximum).toEqual({ width: 420, height: 260 });
    vi.advanceTimersByTime(1);
    expect(rig.window.maximum).toEqual(unbounded);
    expect(rig.window.log.slice(-4)).toEqual(['setMinimumSize 340x140', 'setResizable false', 'setResizable true', 'invalidate']);
  });

  it('releases the constraint when the surface changes', async () => {
    const rig = await fittedRig();
    rig.window.deferConfigure = true;
    pageAnswer(rig, 0, measured(240));
    await vi.waitFor(() => expect(rig.window.maximum).toEqual({ width: 420, height: 260 }));
    publish(rig, { surface: 'input' });
    expect(rig.window.maximum).toEqual(unbounded);
  });

  it('does not fit a panel that the compositor tiled, and measures it again once it floats', async () => {
    const rig = await fittedRig();
    rig.placement = 'tiled';
    pageAnswer(rig, 0, measured(240));
    await settle();
    expect(rig.window.log.filter(entry => entry.startsWith('setMaximumSize'))).toEqual([]);
    expect(setBoundsCalls(rig)).toEqual([]);
    rig.placement = 'floating';
    publish(rig);
    expect(rig.window.measurements).toHaveLength(2);
  });

  it('keeps the size when the fit is what the window and the compositor already have', async () => {
    const rig = await fittedRig();
    pageAnswer(rig, 0, measured(160));
    await settle();
    expect(rig.window.log.filter(entry => entry.startsWith('setMaximumSize'))).toEqual([]);
    expect(setBoundsCalls(rig)).toEqual([]);
  });

  it('holds the hide for Settings until Hyprland reports the placement', async () => {
    const rig = await fittedRig();
    const answered = deferred();
    rig.nextRead = answered.promise;
    const hiding = publish(rig, { surface: 'settings' });
    expect(hiding).toBeInstanceOf(Promise);
    expect(rig.panel.hiding).toBe(true);
    expect(rig.panel.surface).toBe('settings');
    expect(rig.window.visible).toBe(true);
    answered.resolve();
    await hiding;
    expect(rig.panel.hiding).toBe(false);
    expect(rig.window.visible).toBe(false);
    expect(rig.host.republish).toHaveBeenCalledOnce();
    expect(rig.bridge.cancelPanelInteraction).toHaveBeenCalledOnce();
  });

  it('abandons the held hide when the app quits first', async () => {
    const rig = await fittedRig();
    const answered = deferred();
    rig.nextRead = answered.promise;
    const hiding = publish(rig, { surface: 'settings' });
    rig.closing = true;
    answered.resolve();
    await hiding;
    expect(rig.window.visible).toBe(true);
    expect(rig.host.republish).not.toHaveBeenCalled();
  });

  it('saves a native resize only after the compositor confirms that size', async () => {
    const rig = await fittedRig();
    pageAnswer(rig, 0, measured(160));
    await settle();
    rig.window.lateConfigure({ width: 480, height: 240 });
    await settle();
    expect(rig.persistence.track).toHaveBeenCalledOnce();
    expect(rig.persistence.save).not.toHaveBeenCalled();
    rig.window.userResize({ width: 500, height: 252 });
    await settle();
    expect(rig.persistence.track).toHaveBeenCalledTimes(2);
    expect(rig.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 500, Height: 252 });
  });

  it.each([false, true])('ends a resize check that quit interrupted unless a quit waits for the size (waiting: %s)', async waiting => {
    const rig = await fittedRig();
    pageAnswer(rig, 0, measured(160));
    await settle();
    const answered = deferred();
    rig.nextRead = answered.promise;
    rig.window.userResize({ width: 500, height: 252 });
    const [check] = rig.persistence.track.mock.calls[0] as [Promise<void>];
    rig.closing = true;
    rig.draining = waiting;
    answered.resolve();
    await check;
    expect(rig.persistence.save.mock.calls).toEqual(waiting ? [[{ Width: 500, Height: 252 }]] : []);
  });

  it.each([
    ['the app quits', (rig: Rig) => { rig.closing = true; }],
    ['the window is destroyed', (rig: Rig) => { rig.window.destroyed = true; }]
  ] as const)('leaves the window alone at the paint deadline when %s', async (_reason, end) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const rig = createRig({ desktop: 'hyprland' });
    publish(rig);
    await settle();
    rig.window.deferConfigure = true;
    pageAnswer(rig, 0, measured(240));
    await settle();
    expect(rig.window.maximum).toEqual({ width: 420, height: 260 });
    end(rig);
    vi.advanceTimersByTime(1500);
    expect(rig.window.maximum).toEqual({ width: 420, height: 260 });
  });

  it('stops asking the compositor once the app quits', async () => {
    const rig = await fittedRig();
    const painted = deferred();
    rig.window.paintGate = painted.promise;
    rig.window.deferConfigure = true;
    pageAnswer(rig, 0, measured(240));
    await vi.waitFor(() => expect(rig.window.maximum).toEqual({ width: 420, height: 260 }));
    const reads = rig.hyprland.readGeometry.mock.calls.length;
    rig.closing = true;
    painted.resolve();
    await settle();
    expect(rig.hyprland.readGeometry).toHaveBeenCalledTimes(reads);
  });

  it('does not fit the panel after the app began to quit', async () => {
    const rig = await fittedRig();
    rig.closing = true;
    pageAnswer(rig, 0, measured(240));
    await settle();
    expect(setBoundsCalls(rig)).toEqual([]);
  });

  it('keeps the panel when the user comes back before Hyprland answers', async () => {
    const rig = await fittedRig();
    const answered = deferred();
    rig.nextRead = answered.promise;
    const hiding = publish(rig, { surface: 'settings' });
    publish(rig, { surface: 'answer' });
    expect(rig.panel.hiding).toBe(false);
    answered.resolve();
    await hiding;
    expect(rig.window.visible).toBe(true);
    expect(rig.host.republish).not.toHaveBeenCalled();
  });

  it('asks Hyprland for the placement when the user hides the panel, but not when a capture hides it', async () => {
    const hidden = await fittedRig();
    const holding = publish(hidden, { visible: false });
    expect(holding).toBeInstanceOf(Promise);
    expect(hidden.panel.hiding).toBe(true);
    await holding;
    expect(hidden.window.visible).toBe(false);
    const capturing = await fittedRig();
    expect(publish(capturing, {}, true)).toBeUndefined();
    expect(capturing.window.visible).toBe(false);
    const both = await fittedRig();
    expect(publish(both, { visible: false }, true)).toBeUndefined();
    expect(both.window.visible).toBe(false);
  });

  it.each([
    ['floating', ['setMinimumSize 340x140', 'setResizable false', 'setResizable true', 'invalidate', 'send']],
    ['tiled', ['setMinimumSize 340x140', 'send']]
  ] as const)('handles the size hints of a %s panel when it leaves the Question', async (placement, calls) => {
    const rig = createRig({ desktop: 'hyprland' });
    rig.placement = placement;
    publish(rig);
    await settle();
    publish(rig, { surface: 'input' });
    rig.window.log.length = 0;
    publish(rig, { surface: 'answer' });
    // A floating panel refreshes its hints so the next native resize works. A tiled panel has no hints to refresh.
    expect(rig.window.log).toEqual(calls);
  });

  it('asks Hyprland again after a surface change only when the change needs another size', async () => {
    const fresh = await fittedRig();
    const before = fresh.hyprland.readGeometry.mock.calls.length;
    publish(fresh, { surface: 'input' });
    await settle();
    expect(fresh.hyprland.readGeometry).toHaveBeenCalledTimes(before);
    // A saved 404 x 160 panel must grow to the 180 px Question minimum.
    const saved = createRig({ desktop: 'hyprland', savedSize: { Width: 404, Height: 160 } });
    publish(saved);
    await settle();
    const first = saved.hyprland.readGeometry.mock.calls.length;
    publish(saved, { surface: 'input' });
    await settle();
    expect(saved.hyprland.readGeometry.mock.calls.length).toBeGreaterThan(first);
  });

  it('ignores native resizes while the panel has no layout, is hidden or holds a fit', async () => {
    const fresh = createRig({ desktop: 'hyprland' });
    fresh.window.userResize({ width: 500, height: 252 });
    expect(fresh.persistence.track).not.toHaveBeenCalled();
    const hidden = await fittedRig();
    await publish(hidden, { visible: false });
    hidden.window.userResize({ width: 500, height: 252 });
    expect(hidden.persistence.track).not.toHaveBeenCalled();
    const holding = await fittedRig();
    holding.window.deferConfigure = true;
    pageAnswer(holding, 0, measured(240));
    await vi.waitFor(() => expect(holding.window.maximum).toEqual({ width: 420, height: 260 }));
    // The held size hints stop the window from resizing, so the compositor reports the size by itself.
    holding.window.configure({ width: 500, height: 252 });
    holding.window.emit('resize');
    expect(holding.persistence.track).not.toHaveBeenCalled();
  });
});

describe('the first Hyprland map', () => {
  it('does not save the size that the compositor applies with the map', async () => {
    const rig = createRig({ desktop: 'hyprland' });
    const painted = deferred();
    rig.window.paintGate = painted.promise;
    publish(rig);
    // The compositor configures the window at the map. Electron reports a maximize before the resize.
    rig.window.configure({ width: 480, height: 200 });
    rig.window.emit('maximize');
    rig.window.emit('resize');
    await settle();
    expect(rig.persistence.save).not.toHaveBeenCalled();
    painted.resolve();
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    rig.window.userResize({ width: 500, height: 252 });
    await settle();
    expect(rig.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 500, Height: 252 });
  });

  it('counts a maximize event as the map only while the map runs', async () => {
    const rig = createRig({ desktop: 'hyprland' });
    publish(rig);
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    rig.window.userResize({ width: 500, height: 252 });
    await settle();
    expect(rig.persistence.save).toHaveBeenCalledOnce();
    // A later maximize must not turn this size into the map size.
    rig.window.emit('maximize');
    rig.window.lateConfigure({ width: 480, height: 200 });
    await settle();
    rig.window.userResize({ width: 500, height: 252 });
    await settle();
    expect(rig.persistence.save.mock.calls).toEqual([[{ Width: 500, Height: 252 }], [{ Width: 500, Height: 252 }]]);
  });

  it('takes only the first maximize event as the map size', async () => {
    const rig = createRig({ desktop: 'hyprland' });
    const painted = deferred();
    rig.window.paintGate = painted.promise;
    publish(rig);
    rig.window.configure({ width: 480, height: 200 });
    rig.window.emit('maximize');
    // A later configure during the map is a real resize, even when it comes with another maximize event.
    rig.window.configure({ width: 500, height: 252 });
    rig.window.emit('maximize');
    rig.window.emit('resize');
    await settle();
    expect(rig.persistence.save).toHaveBeenCalledExactlyOnceWith({ Width: 500, Height: 252 });
    painted.resolve();
  });

  it('asks once at the map when no Hyprland session runs', async () => {
    const rig = createRig({ desktop: 'other' });
    rig.session = false;
    rig.known = false;
    publish(rig);
    // One read at the map, then three placement attempts. Without a session a null answer ends the map read at once.
    await vi.waitFor(() => expect(rig.hyprland.readGeometry).toHaveBeenCalledTimes(4), { timeout: 3000 });
    await sleep(150);
    expect(rig.hyprland.readGeometry).toHaveBeenCalledTimes(4);
  });

  it('applies the saved size when the window or the compositor has another size, and only then', async () => {
    const saved = { Width: 404, Height: 160 };
    // Creating the module logs its own restore. Each case clears that log first.
    const settled = createRig({ desktop: 'hyprland', savedSize: saved });
    settled.window.log.length = 0;
    publish(settled);
    await settle();
    expect(settled.window.log.filter(entry => entry.startsWith('setMaximumSize'))).toEqual([]);
    const mapped = createRig({ desktop: 'hyprland', savedSize: saved });
    mapped.window.compositor = { width: 420, height: 180 };
    mapped.window.log.length = 0;
    publish(mapped);
    await vi.waitFor(() => expect(mapped.window.log).toContain('setBounds 404x160@100,100'));
    const resized = createRig({ desktop: 'hyprland', savedSize: saved });
    resized.window.configure({ width: 420, height: 180 });
    resized.window.compositor = { width: 404, height: 160 };
    resized.window.log.length = 0;
    publish(resized);
    await vi.waitFor(() => expect(resized.window.log).toContain('setBounds 404x160@100,100'));
  });
});

describe('Hyprland placement after Settings', () => {
  /** Opens Settings over a panel with the placement `before` at the map and `atHide` when Settings opens. A map rule gives it `after`. Then Settings closes. */
  async function closeSettings(before: Placement, after: Placement, atHide = before) {
    const rig = createRig({ desktop: 'hyprland' });
    rig.placement = before;
    publish(rig);
    await settle();
    // Hyprland can change the placement without a resize, so the panel reads it again when it hides.
    rig.placement = atHide;
    const answered = deferred();
    rig.nextRead = answered.promise;
    const hiding = publish(rig, { surface: 'settings' });
    answered.resolve();
    await hiding;
    rig.placement = after;
    publish(rig, { surface: 'answer' });
    return rig;
  }

  it.each([['floating', 'tiled'], ['tiled', 'floating']] as const)('puts a %s panel back after a map rule made it %s', async (before, after) => {
    const rig = await closeSettings(before, after);
    await vi.waitFor(() => expect(rig.hyprland.restorePlacement).toHaveBeenCalledExactlyOnceWith('0x1', before, expect.any(AbortSignal)));
    await settle();
    expect(rig.placement).toBe(before);
    // A panel that floats again is fitted again. A tiled panel is not.
    expect(rig.window.measurements).toHaveLength(before === 'floating' ? 2 : 0);
  });

  it('does not ask for a restore when Settings left the placement alone', async () => {
    const rig = await closeSettings('floating', 'floating');
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(2));
    expect(rig.hyprland.restorePlacement).not.toHaveBeenCalled();
  });

  it('never restores a fullscreen placement', async () => {
    const rig = await closeSettings('fullscreen', 'floating');
    await vi.waitFor(() => expect(rig.window.measurements).toHaveLength(1));
    expect(rig.hyprland.restorePlacement).not.toHaveBeenCalled();
  });

  it('does not fight a compositor that made the panel fullscreen', async () => {
    const rig = await closeSettings('floating', 'fullscreen');
    await settle();
    expect(rig.hyprland.restorePlacement).not.toHaveBeenCalled();
  });

  it('puts back the placement that Hyprland reported at hide, not the one from the map', async () => {
    const rig = await closeSettings('floating', 'floating', 'tiled');
    await vi.waitFor(() => expect(rig.hyprland.restorePlacement).toHaveBeenCalledExactlyOnceWith('0x1', 'tiled', expect.any(AbortSignal)));
  });
});
