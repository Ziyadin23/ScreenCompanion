import { describe, expect, it, vi } from 'vitest';
import { PROVIDERS, type DesktopAction, type VaultData } from '../../src/contracts';
import { defaultModels, defaultSettings } from '../../src/contracts/defaults';
import { modelPipeline, rememberModelPipeline } from '../../src/contracts/model-pipelines';
import { SHORTCUT_FIELDS, shortcutsByAction, type ShortcutBindings } from '../../src/contracts/shortcut-display';
import { ShortcutError, ShortcutRestoreError } from '../../src/platform/shortcuts';
import { canResizePanel } from '../../src/main/controller';
import { settingsDraftSchema } from '../../src/main/validation';
import { SettingsError, validateSettings } from '../../src/storage';
import { controllerFixture as fixture, deferred } from './controller-fixture';

describe('production lifecycle with injected native boundaries', () => {
  it('rejects Custom without a current instruction before applying shortcuts or writing settings', async () => {
    const f = fixture({ ...defaultSettings('synthetic-key'), CommandsShown: true, CustomInstruction: 'Previous instruction' });
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const first = f.controller.getSettingsDraft();
    first.values.CustomInstruction = '';
    const write = f.delaySave();
    const pending = f.controller.saveSettings(first);
    await write.started;
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    const second = f.controller.getSettingsDraft();
    second.values.ResponseMode = 'Custom';
    write.resolve(); await pending;
    f.applyShortcuts.mockClear();
    await expect(f.controller.saveSettings(second)).rejects.toThrow(/custom instruction/i);
    expect(f.applyShortcuts).not.toHaveBeenCalled();
    expect(f.save).toHaveBeenCalledTimes(1);
    expect(f.controller.getState().surface).toBe('settings');
  });

  it('does not rewrite existing normalized settings at startup even when help has never been shown', async () => {
    const saved = { ...defaultSettings('synthetic-existing'), PipelineMode: 'Thorough' as const, CommandsShown: false };
    const f = fixture(saved); await f.controller.initialize();
    expect(f.save).not.toHaveBeenCalled(); expect(saved.CommandsShown).toBe(false);
    expect(f.controller.getSettingsDraft().values).toMatchObject({ CommandsShown: true, PipelineMode: 'Thorough' });
    await f.controller.command({ type: 'settings' }); await f.controller.saveSettings(f.controller.getSettingsDraft());
    expect(f.save).toHaveBeenCalledTimes(1); expect(f.save.mock.calls[0]![0].CommandsShown).toBe(true);
  });
  it('shows Linux shortcut help when commands have never been shown', async () => {
    const f = fixture({ ...defaultSettings('synthetic-key'), CommandsShown: false }, 'Thorough', 'linux');
    await f.controller.initialize();
    const state = f.controller.getState();
    expect(state).toMatchObject({ visible: true, surface: 'answer' });
    const actions = [...state.answer.matchAll(/^--action=([\w-]+) /gm)].map(match => match[1]).sort();
    expect(actions).toEqual(['capture', 'exit', 'input', 'input-with-screenshot', 'settings', 'test', 'visibility']);
    expect(state.answer).toMatch(/--action=input — Open or focus Question\./);
    expect(state.answer).toMatch(/--action=input-with-screenshot — Open Question, or send .* with a screenshot if the question field has focus\./);
    expect(state.answer).toContain('Enter sends text only.');
    expect(state.answer).toContain('Reopen SC to restore a hidden window.');
    expect(state.answer).toContain('SC windows can appear in recordings.');
  });
  it('keeps generic Linux input opening separate from the explicit screenshot shortcut action', async () => {
    const f = fixture(undefined, 'Thorough', 'linux'); await f.controller.initialize(); f.host.isFocused.mockReturnValue(true);
    f.controller.onAction('input'); expect(f.host.inputAction).toHaveBeenLastCalledWith(false);
    f.controller.onAction('input-with-screenshot'); expect(f.host.inputAction).toHaveBeenLastCalledWith(true);
    expect(f.platform.captureMonitor).not.toHaveBeenCalled(); expect(f.run).not.toHaveBeenCalled();
  });
  it('shows the native Plasma shortcut instructions after first-run Setup', async () => {
    const f = fixture(null, 'Thorough', 'linux', 'production', 'plasma');
    await f.controller.initialize();
    await f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-key' });
    const state = f.controller.getState();
    expect(state).toMatchObject({ linuxDesktop: 'plasma', visible: true, surface: 'answer' });
    expect(state.answer).toContain('System Settings → Keyboard → Shortcuts');
    expect(state.answer).toContain('Add New → Application');
    expect(state.answer).toContain('Question with screenshot');
    expect(state.answer).not.toContain('Hyprland');
    expect(f.save).toHaveBeenCalledOnce();
    expect(f.run).not.toHaveBeenCalled();
  });
  it('dispatches visibility and Exit during Linux Setup without running actions that need saved settings', async () => {
    const f = fixture(null, 'Thorough', 'linux', 'production', 'plasma');
    let dispatch: ((action: DesktopAction) => void) | undefined;
    f.platform.startActionDispatch = vi.fn(onAction => { dispatch = onAction; });
    const exit = vi.spyOn(f.host, 'exit');
    await f.controller.initialize();
    expect(dispatch).toBeTypeOf('function');
    for (const action of ['capture', 'input', 'input-with-screenshot', 'settings', 'test'] as const) dispatch!(action);
    expect(f.controller.getState()).toMatchObject({ surface: 'setup', visible: true, ready: false });
    expect(f.run).not.toHaveBeenCalled();
    expect(f.platform.captureMonitor).not.toHaveBeenCalled();
    dispatch!('visibility');
    expect(f.controller.getState().visible).toBe(false);
    dispatch!('visibility');
    expect(f.controller.getState().visible).toBe(true);
    dispatch!('exit');
    expect(exit).toHaveBeenCalledOnce();
    expect(f.save).not.toHaveBeenCalled();
  });
  it('keeps Linux Setup hidden when the user hides it during Save', async () => {
    const f = fixture(null, 'Thorough', 'linux');
    await f.controller.initialize();
    f.controller.restore();
    const save = f.delaySave();
    const setup = f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-key' });
    await save.started;
    f.controller.onAction('visibility');
    f.controller.restore();
    expect(f.controller.getState().visible).toBe(true);
    f.controller.onAction('visibility');
    expect(f.controller.getState()).toMatchObject({ surface: 'setup', visible: false });
    save.resolve();
    await setup;
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', visible: false, ready: true });
  });
  it('does not resume initialization after Exit interrupts Linux Setup', async () => {
    const f = fixture(null, 'Thorough', 'linux');
    await f.controller.initialize();
    const startup = deferred<void>();
    f.applyShortcuts.mockReturnValueOnce(startup.promise);
    const setup = f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-key' });
    await vi.waitFor(() => expect(f.applyShortcuts).toHaveBeenCalled());
    f.controller.onAction('exit');
    startup.resolve();
    await expect(setup).resolves.toBeUndefined();
    expect(f.controller.getState()).toMatchObject({ surface: 'setup', ready: false });
  });
  it('uses Linux capture-test guidance in key-free preview state', async () => {
    const f = fixture(null, 'Thorough', 'linux', 'captureTest', 'plasma');
    await f.controller.initialize();
    expect(f.controller.getState().answer).toContain('Capture test shortcut');
    expect(f.controller.getState().answer).not.toMatch(/Windows|Ctrl\+/);
  });
  it.each(['Thorough', 'Direct'] as const)('answers text-only with %s selected without consulting capture services', async mode => {
    const f = fixture(undefined, mode); Object.assign(f.platform, { captureSelection: 'portal' });
    f.platform.captureMonitor = vi.fn(async () => { throw new Error('Must not open the portal'); });
    await f.controller.initialize();
    const pending = f.controller.command({ type: 'submit', question: ' Explain the supplied text. ', includeScreenshot: false });
    expect(f.run).toHaveBeenCalledOnce();
    expect(f.run.mock.calls[0]![0]).toMatchObject({ jpeg: null, typedQuestion: 'Explain the supplied text.', configuration: { mode } });
    expect(f.platform.captureMonitor).not.toHaveBeenCalled(); expect(f.platform.activeMonitor).not.toHaveBeenCalled(); expect(f.platform.monitorForWindow).not.toHaveBeenCalled();
    f.outcome.resolve({ text: 'Text-only answer', requestId: 'synthetic' }); await pending;
    expect(f.controller.getState()).toMatchObject({ busy: false, answer: 'Text-only answer' });
  });
  it('routes a focused global input action to the renderer without resubmitting or capturing', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'showInput' }); f.host.inputAction.mockClear();
    f.host.isFocused.mockReturnValue(true); f.controller.onAction('input');
    expect(f.host.inputAction).toHaveBeenCalledExactlyOnceWith(true);
    expect(f.run).not.toHaveBeenCalled(); expect(f.platform.captureMonitor).not.toHaveBeenCalled();
    f.host.inputAction.mockClear(); f.host.isFocused.mockReturnValue(false); f.controller.onAction('input');
    await vi.waitFor(() => expect(f.host.inputAction).toHaveBeenCalledExactlyOnceWith(false));
    expect(f.controller.getState().surface).toBe('input');
  });
  it('retains custom opening bindings and accepts measured input height only on the input surface', async () => {
    const saved = { ...defaultSettings('synthetic'), CommandsShown: true, InputShortcut: { Modifiers: 2, Key: 81 } };
    const f = fixture(saved); await f.controller.initialize();
    await f.controller.command({ type: 'inputHeight', height: 80 }); expect(f.host.inputHeight).not.toHaveBeenCalled();
    await f.controller.command({ type: 'showInput' }); f.host.inputAction.mockClear(); f.host.isFocused.mockReturnValue(true);
    f.controller.onAction('input'); expect(f.host.inputAction).toHaveBeenCalledExactlyOnceWith(false);
    await f.controller.command({ type: 'inputHeight', height: 80 }); expect(f.host.inputHeight).toHaveBeenCalledExactlyOnceWith(80);
  });
  it('opens a usable Linux window at startup even without tray or shortcut access', async () => {
    const f = fixture(undefined, 'Thorough', 'linux'); await f.controller.initialize();
    expect(f.controller.getState()).toMatchObject({ platform: 'linux', visible: true, surface: 'input' });
  });
  it('lets the portal choose the monitor and keeps the last answer when capture is cancelled', async () => {
    const f = fixture(); Object.assign(f.platform, { captureSelection: 'portal' });
    await f.controller.initialize();
    const first = f.controller.command({ type: 'capture' });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalledOnce());
    f.outcome.resolve({ text: 'Retained synthetic answer', requestId: 'synthetic' }); await first;
    expect(f.platform.activeMonitor).not.toHaveBeenCalled();
    expect(f.platform.captureMonitor).toHaveBeenCalledWith(undefined);
    f.platform.captureMonitor = vi.fn(async () => { throw new Error('cancelled'); });
    await f.controller.command({ type: 'capture' });
    expect(f.run).toHaveBeenCalledTimes(1);
    expect(f.controller.getState().answer).toBe('Retained synthetic answer');
    expect(f.controller.getState().busy).toBe(false);
  });
  it('returns to typed input without calling a provider when the portal capture fails', async () => {
    const f = fixture(); Object.assign(f.platform, { captureSelection: 'portal' });
    await f.controller.initialize(); await f.controller.command({ type: 'showInput' });
    f.platform.captureMonitor = vi.fn(async () => { throw new Error('cancelled'); });
    await expect(f.controller.command({ type: 'submit', question: 'synthetic typed question', includeScreenshot: true })).rejects.toMatchObject({ code: 'CAPTUREFAILED' });
    expect(f.controller.getState()).toMatchObject({ surface: 'input', busy: false, visible: true });
    expect(f.run).not.toHaveBeenCalled();
  });
  it('permits native edge resizing for the three visible panel surfaces, including while waiting for an answer', () => {
    const state = { ...fixture().controller.getState(), ready: true, visible: true, busy: true };
    for (const surface of ['answer', 'input', 'captureTest'] as const) expect(canResizePanel({ ...state, surface }, false)).toBe(true);
  });
  it('keeps Settings, setup, hidden, uninitialized and capturing surfaces outside native edge resizing', () => {
    const state = { ...fixture().controller.getState(), ready: true, visible: true, surface: 'answer' as const };
    for (const surface of ['settings', 'setup'] as const) expect(canResizePanel({ ...state, surface }, false)).toBe(false);
    expect(canResizePanel({ ...state, visible: false }, false)).toBe(false);
    expect(canResizePanel({ ...state, ready: false }, false)).toBe(false);
    expect(canResizePanel(state, true)).toBe(false);
  });
  it('drops move and resize IPC while hidden or capturing, then permits a visible interaction', async () => {
    const f = fixture();
    f.platform.beginMove = vi.fn(); f.platform.beginResize = vi.fn();
    await f.controller.initialize();
    await f.controller.command({ type: 'beginMove' });
    await f.controller.command({ type: 'beginResize', edge: 'left' });
    expect(f.platform.beginMove).not.toHaveBeenCalled(); expect(f.platform.beginResize).not.toHaveBeenCalled();
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'beginMove' });
    await f.controller.command({ type: 'beginResize', edge: 'left' });
    expect(f.platform.beginMove).toHaveBeenCalledOnce(); expect(f.platform.beginResize).toHaveBeenCalledOnce();
    const capture = deferred<Awaited<ReturnType<typeof f.platform.captureMonitor>>>();
    f.platform.captureMonitor = vi.fn(() => capture.promise);
    const request = f.controller.command({ type: 'capture' });
    await vi.waitFor(() => expect(f.platform.captureMonitor).toHaveBeenCalledOnce());
    await f.controller.command({ type: 'beginMove' });
    await f.controller.command({ type: 'beginResize', edge: 'left' });
    expect(f.platform.beginMove).toHaveBeenCalledOnce(); expect(f.platform.beginResize).toHaveBeenCalledOnce();
    capture.resolve({ jpeg: f.jpeg, bounds: { x: 0, y: 0, width: 1920, height: 1080 } });
    f.outcome.resolve({ text: 'Synthetic answer', requestId: 'synthetic' }); await request;
    await f.controller.command({ type: 'beginMove' });
    await f.controller.command({ type: 'beginResize', edge: 'right' });
    expect(f.platform.beginMove).toHaveBeenCalledTimes(2); expect(f.platform.beginResize).toHaveBeenCalledTimes(2);
  });
  it('permits update restart only from idle visible Settings, after settings writes and dialogs finish', async () => {
    const f = fixture(); expect(f.controller.canInstallUpdate()).toBe(false);
    await f.controller.initialize(); expect(f.controller.canInstallUpdate()).toBe(false);
    const request = f.controller.command({ type: 'capture' });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalled());
    await f.controller.command({ type: 'settings' }); expect(f.controller.canInstallUpdate()).toBe(false);
    f.outcome.resolve({ text: 'Retained answer', requestId: 'synthetic' }); await request;
    expect(f.controller.canInstallUpdate()).toBe(true);
    const saved = deferred<void>(); f.save.mockReturnValueOnce(saved.promise);
    const writing = f.controller.saveSettings(f.controller.getSettingsDraft());
    await vi.waitFor(() => expect(f.save).toHaveBeenCalled()); expect(f.controller.canInstallUpdate()).toBe(false);
    saved.resolve(); await writing;
    await f.controller.command({ type: 'settings' });
    const color = deferred<string | null>(); f.platform.chooseColor = vi.fn(() => color.promise);
    const choosing = f.controller.chooseColor('#123456'); expect(f.controller.canInstallUpdate()).toBe(false);
    color.resolve(null); await choosing; expect(f.controller.canInstallUpdate()).toBe(true);
    await f.controller.command({ type: 'toggleVisibility' }); expect(f.controller.canInstallUpdate()).toBe(false);
    f.controller.dispose(); expect(f.controller.canInstallUpdate()).toBe(false);
  });
  it('does not start a capture or write settings once update installation starts', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft();
    f.controller.setUpdateState({ status: 'installing', version: '0.5.0-beta.4', progress: 100, message: 'Restarting' });
    await f.controller.command({ type: 'showInput' }); await f.controller.command({ type: 'capture' });
    await expect(f.controller.saveSettings(draft)).rejects.toMatchObject({ code: 'UPDATEBUSY' });
    expect(f.controller.getState().surface).toBe('settings'); expect(f.platform.captureMonitor).not.toHaveBeenCalled(); expect(f.save).not.toHaveBeenCalled();
  });
  it('waits for setup before registering shortcuts and makes no model request', async () => {
    const f = fixture(null); await f.controller.initialize();
    expect(f.controller.getState().surface).toBe('setup'); expect(f.platform.applyShortcuts).not.toHaveBeenCalled();
    await f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' });
    expect(f.save).toHaveBeenCalled(); expect(f.controller.getState().ready).toBe(true); expect(f.run).not.toHaveBeenCalled();
    const state = JSON.stringify(f.controller.getState()); expect(state).not.toContain('synthetic-new-key');
  });
  it('leaves first-run Setup usable, attaches panel controls, and reports SHORTCUTFAILED after saving the key', async () => {
    const f = fixture(null); await f.controller.initialize();
    const attachPanel = vi.spyOn(f.platform, 'attachPanel');
    f.applyShortcuts.mockRejectedValue(new Error('Synthetic occupied binding'));
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' })).resolves.toBeUndefined();
    expect(f.save).toHaveBeenCalledOnce();
    expect(f.applyShortcuts).toHaveBeenCalledTimes(2);
    expect(attachPanel).toHaveBeenCalledOnce();
    expect(f.controller.getState()).toMatchObject({ ready: true, surface: 'answer', visible: true,
      error: { code: 'SHORTCUTS-SHORTCUTFAILED', message: expect.stringContaining('panel controls or the tray menu') } });
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' })).resolves.toBeUndefined();
    expect(f.save).toHaveBeenCalledOnce();
  });
  it('leaves first-run Setup usable and reports DISPLAYFAILED when the panel cannot attach', async () => {
    const f = fixture(null); await f.controller.initialize();
    const attachPanel = vi.fn(() => { throw new Error('Synthetic panel failure'); });
    f.platform.attachPanel = attachPanel;
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' })).resolves.toBeUndefined();
    expect(f.save).toHaveBeenCalledOnce();
    expect(attachPanel).toHaveBeenCalledOnce();
    expect(f.controller.getState()).toMatchObject({ ready: true, surface: 'answer', visible: true,
      error: { code: 'DISPLAY-DISPLAYFAILED', message: 'SC could not attach its panel controls. Restart SC.' } });
  });
  it('throws SHORTCUTFAILED and DISPLAYFAILED on startup without pre-setting state.error', async () => {
    const shortcuts = fixture();
    shortcuts.applyShortcuts.mockRejectedValue(new Error('Synthetic occupied binding'));
    await expect(shortcuts.controller.initialize()).rejects.toMatchObject({ code: 'SHORTCUTFAILED' });
    expect(shortcuts.controller.getState().error).toBeNull();

    const display = fixture();
    display.platform.attachPanel = vi.fn(() => { throw new Error('Synthetic panel failure'); });
    await expect(display.controller.initialize()).rejects.toMatchObject({ code: 'DISPLAYFAILED' });
    expect(display.controller.getState().error).toBeNull();
  });
  it.each(PROVIDERS)('saves %s setup with its model defaults and uses that service on the first request', async provider => {
    const f = fixture(null); await f.controller.initialize();
    await f.controller.setup({ provider, apiKey: '  synthetic-service-key  ' });
    expect(f.save.mock.calls[0]?.[0]).toMatchObject({ ApiKey: 'synthetic-service-key', Models: defaultModels(provider),
      ProviderKeys: { [provider]: 'synthetic-service-key' } });
    expect(f.controller.getSettingsDraft()).toMatchObject({ values: { Models: defaultModels(provider) }, keyPresence: { [provider]: true } });
    expect(f.run).not.toHaveBeenCalled();
    const request = f.controller.command({ type: 'capture' });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalledOnce());
    expect(f.run.mock.calls[0]?.[0]).toMatchObject({ apiKey: 'synthetic-service-key', configuration: { provider, answerModel: defaultModels(provider).AnswerModel } });
    f.outcome.resolve({ text: 'Synthetic answer', requestId: 'synthetic' }); await request;
    expect(JSON.stringify(f.controller.getState())).not.toContain('synthetic-service-key');
  });
  it.each(PROVIDERS.flatMap(provider => (['Thorough', 'Direct'] as const).map(processMode => ({ provider, processMode }))))(
    'keeps setup usable for $provider with inherited $processMode, including after restart', async ({ provider, processMode }) => {
      const f = fixture(null, processMode); await f.controller.initialize();
      await f.controller.setup({ provider, apiKey: 'synthetic-provider-key' });
      const expected = processMode;
      expect(f.controller.getSettingsDraft().values.PipelineMode).toBe(expected);
      const saved = f.save.mock.calls.at(-1)![0];
      const restarted = fixture(saved, processMode); await restarted.controller.initialize();
      expect(restarted.controller.getSettingsDraft()).toMatchObject({ values: { PipelineMode: expected, Models: { Provider: provider } }, keyPresence: { [provider]: true } });
      expect(f.run).not.toHaveBeenCalled(); expect(restarted.run).not.toHaveBeenCalled();
    });
  it('retains unsaved Settings across activation and hide/restore, blocking update restart until discarded', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    expect(f.controller.canInstallUpdate()).toBe(true);
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: f.controller.getState().settingsSession });
    expect(f.controller.canInstallUpdate()).toBe(false);
    await f.controller.command({ type: 'toggleVisibility' }); f.controller.restore();
    await f.controller.command({ type: 'settings' });
    expect(f.controller.getState().settingsDirty).toBe(true); expect(f.controller.canInstallUpdate()).toBe(false);
    await f.controller.discardSettings(f.controller.getState().settingsSession); await f.controller.command({ type: 'settings' });
    expect(f.controller.getState().settingsDirty).toBe(false); expect(f.controller.canInstallUpdate()).toBe(true);
  });
  it('applies a delayed save without closing a newer Settings draft opened through the input shortcut', async () => {
    const f = fixture();
    await f.controller.initialize();
    const answering = f.controller.command({ type: 'submit', question: 'Synthetic question', includeScreenshot: false });
    f.outcome.resolve({ text: 'Retained answer', requestId: 'synthetic' });
    await answering;
    await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft();
    draft.values.Appearance.TextSizePoints = 18;
    const write = f.delaySave();
    const saving = f.controller.saveSettings(draft);
    await write.started;

    const inputOpened = deferred<void>();
    f.host.inputAction.mockImplementationOnce(() => inputOpened.resolve());
    f.controller.onAction('input');
    await inputOpened.promise;
    expect(f.controller.getState().surface).toBe('input');
    await f.controller.command({ type: 'settings' });
    const newer = f.controller.getSettingsDraft();
    newer.values.CustomInstruction = 'Newer unsaved instruction';
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: newer.session });
    f.platform.closeOwnedDialogs = vi.fn();

    write.resolve();
    await saving;
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', visible: true, settingsDirty: true,
      answer: 'Retained answer', appearance: { TextSizePoints: 18 } });
    expect(f.controller.canInstallUpdate()).toBe(false);
    expect(f.platform.closeOwnedDialogs).not.toHaveBeenCalled();
    expect(f.save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ CustomInstruction: '', ApiKey: 'synthetic-key' }));
    expect(f.run).toHaveBeenCalledOnce();
    expect(f.platform.captureMonitor).not.toHaveBeenCalled();
  });
  it('keeps Question hidden if the user leaves Settings and hides the panel during a save', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const write = f.delaySave();
    const saving = f.controller.saveSettings(f.controller.getSettingsDraft());
    await write.started;
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'toggleVisibility' });
    write.resolve();
    await saving;
    expect(f.controller.getState()).toMatchObject({ surface: 'input', visible: false });
  });
  it('keeps a request error that arrived while Settings was saving', async () => {
    const f = fixture();
    await f.controller.initialize();
    const request = f.controller.command({ type: 'submit', question: 'Synthetic question', includeScreenshot: false });
    await f.controller.command({ type: 'settings' });
    const write = f.delaySave();
    const saving = f.controller.saveSettings(f.controller.getSettingsDraft());
    await write.started;
    f.outcome.reject(new Error('private request failure'));
    await request;
    const requestError = f.controller.getState().error;
    expect(requestError?.code).toBe('APIREQUEST-UNEXPECTED');
    write.resolve();
    await saving;
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', busy: false, error: requestError });
  });
  it('rejects a Save from an older session that reaches the controller after Settings reopens', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const old = f.controller.getSettingsDraft();
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: f.controller.getState().settingsSession });
    f.applyShortcuts.mockClear();
    expect(f.controller.getSettingsDraft().session).not.toBe(old.session);

    await expect(f.controller.saveSettings(old)).rejects.toMatchObject({ code: 'STALEDRAFT' });
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', visible: true, settingsDirty: true });
    expect(f.applyShortcuts).not.toHaveBeenCalled();
    expect(f.save).not.toHaveBeenCalled();
  });
  it('rejects an overlapping save and merges the retry with the newly committed settings and keys', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const first = f.controller.getSettingsDraft();
    first.values.Appearance.TransparencyPercent = 35;
    first.values.Capture = { Modifiers: 2, Key: 81 };
    first.values.Models = defaultModels('DeepSeek');
    first.pipelineUpdates = rememberModelPipeline([], first.values.Models, 'Direct');
    first.keyUpdates.DeepSeek = 'synthetic-first-key';
    const write = f.delaySave();
    const saving = f.controller.saveSettings(first);
    await write.started;

    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    const second = f.controller.getSettingsDraft();
    second.values.Appearance.TextSizePoints = 18;
    second.pipelineUpdates = rememberModelPipeline([], defaultModels('Groq'), 'Direct');
    second.keyUpdates.Groq = 'synthetic-second-key';
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: second.session });
    f.applyShortcuts.mockClear();
    await expect(f.controller.saveSettings(second)).resolves.toBe('busy');
    expect(f.save).toHaveBeenCalledOnce();
    expect(f.applyShortcuts).not.toHaveBeenCalled();
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true });

    write.resolve();
    await saving;
    expect(f.controller.getState().settingsKeyPresence).toMatchObject({ OpenAI: true, DeepSeek: true, Groq: false });
    await f.controller.saveSettings(second);
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', settingsDirty: false, appearance: { TransparencyPercent: 35, TextSizePoints: 18 } });
    expect(f.save).toHaveBeenCalledTimes(2);
    const saved = f.save.mock.calls[1]![0];
    expect(saved).toMatchObject({ Models: defaultModels('DeepSeek'), PipelineMode: 'Direct', Capture: { Modifiers: 2, Key: 81 },
      ApiKey: 'synthetic-first-key', ProviderKeys: { OpenAI: 'synthetic-key', DeepSeek: 'synthetic-first-key', Groq: 'synthetic-second-key' } });
    expect(modelPipeline(saved.ModelPipelines, defaultModels('DeepSeek'))).toBe('Direct');
    expect(modelPipeline(saved.ModelPipelines, defaultModels('Groq'))).toBe('Direct');
    expect(f.applyShortcuts).toHaveBeenCalledExactlyOnceWith(saved, false, f.controller.onAction);
    expect(f.run).not.toHaveBeenCalled();
  });
  it('retains independent model edits and their model-specific pipelines when a newer draft saves', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const first = f.controller.getSettingsDraft();
    const originalModel = first.values.Models!;
    first.values.Models = { ...originalModel, AnswerModel: 'gpt-synthetic-answer' };
    const write = f.delaySave();
    const saving = f.controller.saveSettings(first);
    await write.started;
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    const second = f.controller.getSettingsDraft();
    second.values.Models = { ...second.values.Models!, VisionModel: 'gpt-synthetic-vision' };
    second.pipelineUpdates = rememberModelPipeline([], second.values.Models, 'Direct');

    write.resolve();
    await saving;
    await f.controller.saveSettings(second);
    const saved = f.save.mock.calls[1]![0];
    expect(saved).toMatchObject({ Models: { AnswerModel: 'gpt-synthetic-answer', VisionModel: 'gpt-synthetic-vision' }, PipelineMode: 'Thorough' });
    expect(modelPipeline(saved.ModelPipelines, originalModel)).toBe('Direct');
    expect(modelPipeline(saved.ModelPipelines, saved.Models!)).toBe('Thorough');
  });
  it('rejects an incompatible screen model inherited by a stale Settings retry before registering or writing', async () => {
    const f = fixture();
    const flash = defaultModels('DeepSeek');
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const first = f.controller.getSettingsDraft();
    first.values.Models = { ...flash, VisionModel: 'DEEPSEEK-V4-PRO' };
    first.keyUpdates.DeepSeek = 'synthetic-deepseek-key';
    first.pipelineUpdates = rememberModelPipeline([], flash, 'Direct');
    const write = f.delaySave();
    const saving = f.controller.saveSettings(settingsDraftSchema.parse(first));
    await write.started;
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    const second = f.controller.getSettingsDraft();
    second.values.Models = flash;
    second.modelEdits = ['Provider'];
    second.pipelineUpdates = rememberModelPipeline([], flash, 'Thorough');
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: second.session });
    write.resolve();
    await expect(saving).resolves.toBe('saved');
    const committed = f.controller.getState();
    f.applyShortcuts.mockClear();

    await expect(f.controller.saveSettings(settingsDraftSchema.parse(second))).rejects.toMatchObject({ code: 'INVALIDMODEL' });
    expect(f.applyShortcuts).not.toHaveBeenCalled();
    expect(f.save).toHaveBeenCalledOnce();
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true,
      settingsModels: first.values.Models, settingsModelPipelines: committed.settingsModelPipelines });

    second.modelEdits.push('VisionModel');
    await expect(f.controller.saveSettings(settingsDraftSchema.parse(second))).resolves.toBe('saved');
    expect(f.save.mock.calls[1]![0]).toMatchObject({ Models: flash, PipelineMode: 'Thorough' });
  });
  it('waits for shortcut rollback and keeps a newer draft and recording active after a write failure', async () => {
    const f = fixture();
    await f.controller.initialize();
    const answering = f.controller.command({ type: 'submit', question: 'Synthetic question', includeScreenshot: false });
    f.outcome.resolve({ text: 'Retained answer', requestId: 'synthetic' });
    await answering;
    await f.controller.command({ type: 'settings' });
    const first = f.controller.getSettingsDraft();
    first.values.InputShortcut = { Modifiers: 2, Key: 81 };
    first.keyUpdates.OpenAI = 'synthetic-rejected-key';
    const write = f.delaySave();
    const saving = f.controller.saveSettings(first).catch((error: unknown) => error);
    await write.started;

    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    const second = f.controller.getSettingsDraft();
    second.values.Appearance.TextSizePoints = 18;
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: second.session });
    await f.controller.command({ type: 'recordShortcut', recording: true, session: second.session, focusRevision: f.controller.getState().settingsFocusRevision });
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.objectContaining({ InputShortcut: first.values.InputShortcut }), true, f.controller.onAction);

    const restoreStarted = deferred<void>();
    const restore = deferred<void>();
    f.applyShortcuts.mockImplementationOnce(() => { restoreStarted.resolve(); return restore.promise; });
    write.reject(new Error('private storage failure'));
    await restoreStarted.promise;
    const previous = defaultSettings('synthetic-key');
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.objectContaining({ InputShortcut: previous.InputShortcut }), true, f.controller.onAction);
    const registrations = f.applyShortcuts.mock.calls.length;
    const lateStop = f.controller.command({ type: 'recordShortcut', recording: false, session: first.session, focusRevision: f.controller.getState().settingsFocusRevision });
    await f.controller.command({ type: 'settingsDraftChanged', dirty: false, session: first.session });
    await expect(f.controller.saveSettings(second)).resolves.toBe('busy');
    expect(f.save).toHaveBeenCalledOnce();
    restore.resolve();
    expect(await saving).toMatchObject({ code: 'SAVEFAILED' });
    await lateStop;
    expect(f.applyShortcuts).toHaveBeenCalledTimes(registrations);
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true, answer: 'Retained answer', error: null,
      shortcuts: { input: previous.InputShortcut } });

    await f.controller.command({ type: 'recordShortcut', recording: false, session: second.session, focusRevision: f.controller.getState().settingsFocusRevision });
    await f.controller.saveSettings(second);
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', settingsDirty: false, answer: 'Retained answer' });
    expect(f.save.mock.calls[1]![0]).toMatchObject({ ApiKey: 'synthetic-key', InputShortcut: previous.InputShortcut, Appearance: { TextSizePoints: 18 } });
  });
  it('ignores shortcut recording that arrives during a Settings save', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft(); draft.values.Appearance.TextSizePoints = 18;
    const write = f.delaySave();
    const saving = f.controller.saveSettings(draft);
    await write.started;
    await f.controller.command({ type: 'recordShortcut', recording: true, session: f.controller.getState().settingsSession,
      focusRevision: f.controller.getState().settingsFocusRevision });
    expect(f.applyShortcuts.mock.calls.filter(call => (call as unknown[])[1] === true)).toHaveLength(0);
    write.resolve();
    await expect(saving).resolves.toBe('saved');
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', settingsSaving: false });
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.anything(), false, f.controller.onAction);
    await f.controller.command({ type: 'settings' });
    expect(f.controller.canInstallUpdate()).toBe(true);
  });
  it('leaves the active draft available to retry after shortcut registration rejects the candidate', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft();
    draft.values.Capture = { Modifiers: 2, Key: 81 };
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: draft.session });
    const previous = f.controller.getState().shortcuts;
    f.applyShortcuts.mockRejectedValueOnce(new Error('Synthetic occupied binding'));
    await expect(f.controller.saveSettings(draft)).rejects.toThrow('Synthetic occupied binding');
    expect(f.save).not.toHaveBeenCalled();
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true, shortcuts: previous });
    await f.controller.saveSettings(draft);
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', settingsDirty: false, shortcuts: { capture: draft.values.Capture } });
  });
  describe('after startup could not register the saved shortcuts', () => {
    const custom = Object.fromEntries(SHORTCUT_FIELDS.map(({ field }, index) => [field, { Modifiers: 6, Key: 49 + index }])) as ShortcutBindings;
    const defaults = shortcutsByAction(defaultSettings(''));
    async function startWithOccupiedShortcut(shortcuts = custom) {
      const f = fixture({ ...defaultSettings('synthetic-key'), CommandsShown: true, ...shortcuts }, 'Thorough', 'windows', 'production', undefined,
        settings => validateSettings(settings, 'windows'));
      f.applyShortcuts.mockRejectedValueOnce(new ShortcutError('Synthetic occupied binding'));
      await f.controller.initialize();
      expect(f.controller.getState()).toMatchObject({ shortcuts: defaults, error: { message: 'Synthetic occupied binding' } });
      await f.controller.command({ type: 'settings' });
      return f;
    }
    it('keeps the saved shortcuts in the vault through Saves that do not touch them', async () => {
      const f = await startWithOccupiedShortcut();
      for (const size of [14, 16]) {
        const draft = f.controller.getSettingsDraft();
        draft.values.Appearance.TextSizePoints = size;
        await expect(f.controller.saveSettings(draft)).resolves.toBe('saved');
        expect(f.save.mock.lastCall![0]).toMatchObject({ ...custom, Appearance: { TextSizePoints: size } });
        expect(f.controller.getState().shortcuts).toEqual(defaults);
        await f.controller.command({ type: 'settings' });
      }
    });
    it('keeps the saved shortcuts for the next Save when a write fails', async () => {
      const f = await startWithOccupiedShortcut();
      f.save.mockRejectedValueOnce(new Error('synthetic storage failure'));
      await expect(f.controller.saveSettings(f.controller.getSettingsDraft())).rejects.toMatchObject({ code: 'SAVEFAILED' });
      await expect(f.controller.saveSettings(f.controller.getSettingsDraft())).resolves.toBe('saved');
      expect(f.save.mock.lastCall![0]).toMatchObject(custom);
    });
    it('saves the displayed shortcuts once the user changes one of them', async () => {
      const f = await startWithOccupiedShortcut();
      const Capture = { Modifiers: 3, Key: 81 };
      const draft = f.controller.getSettingsDraft();
      draft.values.Capture = Capture;
      draft.shortcutEdits = ['Capture'];
      await f.controller.saveSettings(draft);
      expect(shortcutsByAction(f.save.mock.lastCall![0])).toEqual({ ...defaults, capture: Capture });
      await f.controller.command({ type: 'settings' });
      await f.controller.saveSettings(f.controller.getSettingsDraft());
      expect(shortcutsByAction(f.save.mock.lastCall![0])).toEqual({ ...defaults, capture: Capture });
    });
    it('replaces saved shortcuts that are invalid in themselves', async () => {
      const f = await startWithOccupiedShortcut({ ...custom, Test: custom.Capture });
      await expect(f.controller.saveSettings(f.controller.getSettingsDraft())).resolves.toBe('saved');
      expect(shortcutsByAction(f.save.mock.lastCall![0])).toEqual(defaults);
    });
  });
  it('forwards a SettingsError from Save without replacing its message', async () => {
    const failure = new SettingsError('The saved settings are invalid, damaged, or unavailable for this Windows user.');
    const f = fixture(undefined, 'Thorough', 'windows', 'production', undefined, () => { throw failure; });
    await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    const error = await f.controller.saveSettings(f.controller.getSettingsDraft()).catch((value: unknown) => value);
    expect(error).toBe(failure);
  });
  it('publishes recovery without writing when native registration cannot restore the previous shortcuts', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: f.controller.getState().settingsSession });
    f.applyShortcuts.mockRejectedValueOnce(new ShortcutRestoreError('Synthetic native restore failure'));

    await expect(f.controller.saveSettings(f.controller.getSettingsDraft())).resolves.toBe('shortcut-restore-failed');
    expect(f.save).not.toHaveBeenCalled();
    expect(f.states.at(-1)).toMatchObject({ surface: 'settings', settingsDirty: true,
      shortcutRecovery: { code: 'SHORTCUTS-RESTOREFAILED', message: expect.stringContaining('Restart SC') } });
  });
  it('publishes shortcut recovery when the failed save belongs to an earlier Settings draft', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft();
    draft.values.Appearance.TextSizePoints = 18;
    const write = f.delaySave();
    const saving = f.controller.saveSettings(draft);
    await write.started;
    await f.controller.command({ type: 'showInput' });
    await f.controller.command({ type: 'settings' });
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: f.controller.getState().settingsSession });
    f.applyShortcuts.mockRejectedValueOnce(new Error('private restore failure'));
    write.reject(new Error('private write failure'));
    expect(await saving).toBe('shortcut-restore-failed');
    expect(f.states.at(-1)).toMatchObject({ surface: 'settings', settingsDirty: true, error: null, appearance: { TextSizePoints: 11 },
      shortcutRecovery: { code: 'SHORTCUTS-RESTOREFAILED', message: expect.stringContaining('Restart SC') } });
    expect(JSON.stringify(f.controller.getState())).not.toContain('private restore failure');
    await f.controller.saveSettings(f.controller.getSettingsDraft());
    expect(f.controller.getState().shortcutRecovery).toBeNull();
  });
  it('keeps failed saves dirty and clears the update guard only after a successful save', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft(); draft.values.CustomInstruction = 'Synthetic changed preference';
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session: draft.session });
    f.save.mockRejectedValueOnce(new Error('synthetic storage failure'));
    await expect(f.controller.saveSettings(draft)).rejects.toMatchObject({ code: 'SAVEFAILED' });
    expect(f.controller.getState().settingsDirty).toBe(true); expect(f.controller.canInstallUpdate()).toBe(false);
    await f.controller.saveSettings(draft); await f.controller.command({ type: 'settings' });
    expect(f.controller.getState().settingsDirty).toBe(false); expect(f.controller.canInstallUpdate()).toBe(true);
  });
  it('keeps the full shortcut set when a recording start reaches hidden Settings', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const session = f.controller.getState().settingsSession;
    await f.controller.command({ type: 'toggleVisibility' });
    await f.controller.onWindowBlur();
    f.applyShortcuts.mockClear();

    await f.controller.command({ type: 'recordShortcut', recording: true, session, focusRevision: f.controller.getState().settingsFocusRevision });
    await f.controller.command({ type: 'settingsDraftChanged', dirty: true, session });
    expect(f.controller.getState()).toMatchObject({ visible: false, settingsDirty: true });
    expect(f.applyShortcuts).not.toHaveBeenCalled();

    await f.controller.command({ type: 'toggleVisibility' });
    await f.controller.command({ type: 'recordShortcut', recording: true, session, focusRevision: f.controller.getState().settingsFocusRevision });
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.anything(), true, expect.any(Function));
    await f.controller.onWindowBlur();
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.anything(), false, expect.any(Function));
  });
  it('drops a recording start when visibility changes before its registration settles', async () => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    const session = f.controller.getState().settingsSession;
    const start = { type: 'recordShortcut', recording: true, session, focusRevision: f.controller.getState().settingsFocusRevision } as const;
    f.applyShortcuts.mockClear();

    const queued = f.controller.command(start);
    await Promise.all([queued, f.controller.command({ type: 'toggleVisibility' })]);
    expect(f.controller.getState().visible).toBe(false);
    expect(f.applyShortcuts).not.toHaveBeenCalled();

    const hidden = f.controller.command(start);
    await Promise.all([hidden, f.controller.command({ type: 'toggleVisibility' })]);
    expect(f.controller.getState().visible).toBe(true);
    expect(f.applyShortcuts).not.toHaveBeenCalled();
  });
  it.each(['window blur', 'refocus', 'hide and show'] as const)('rejects recording from a previous focus after %s', async transition => {
    const f = fixture();
    await f.controller.initialize();
    await f.controller.command({ type: 'settings' });
    f.host.isFocused.mockReturnValue(true);
    const { settingsSession: session, settingsFocusRevision: focusRevision } = f.controller.getState();
    const start = { type: 'recordShortcut', recording: true, session, focusRevision } as const;
    f.applyShortcuts.mockClear();
    if (transition === 'hide and show') {
      const queued = f.controller.command(start);
      await Promise.all([queued, f.controller.command({ type: 'toggleVisibility' }), f.controller.command({ type: 'toggleVisibility' })]);
    } else {
      f.host.isFocused.mockReturnValue(false);
      await f.controller.onWindowBlur();
      if (transition === 'refocus') f.host.isFocused.mockReturnValue(true);
    }
    await f.controller.command(start);
    expect(f.applyShortcuts).not.toHaveBeenCalled();

    f.host.isFocused.mockReturnValue(true);
    await f.controller.command({ ...start, focusRevision: f.controller.getState().settingsFocusRevision });
    await f.controller.command({ ...start, recording: false });
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.anything(), true, f.controller.onAction);
    await f.controller.onWindowBlur();
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.anything(), false, f.controller.onAction);
  });
  it('blocks update restart while recording and releases shortcuts on native window blur', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    const { settingsSession } = f.controller.getState();
    await f.controller.command({ type: 'recordShortcut', recording: true, session: settingsSession, focusRevision: f.controller.getState().settingsFocusRevision });
    expect(f.controller.canInstallUpdate()).toBe(false);
    await f.controller.onWindowBlur();
    expect(f.applyShortcuts).toHaveBeenLastCalledWith(expect.any(Object), false, f.controller.onAction);
    expect(f.controller.canInstallUpdate()).toBe(true);
  });
  it('opens usable input on activation without an answer', async () => {
    const f = fixture(); f.controller.restore(); await f.controller.initialize();
    expect(f.controller.getState()).toMatchObject({ surface: 'input', visible: true });
  });
  it.each(['activation', 'visibility'] as const)('defers early %s while an existing vault is loading', async action => {
    const f = fixture(), loaded = deferred<VaultData | null>();
    f.load.mockReturnValueOnce(loaded.promise);
    const initialization = f.controller.initialize();
    if (action === 'activation') f.controller.restore();
    else await f.controller.command({ type: 'toggleVisibility' });
    expect(f.controller.getState().visible).toBe(false);
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-replacement' })).rejects.toMatchObject({ code: 'NOTREADY' });
    expect(f.save).not.toHaveBeenCalled();
    expect(f.platform.applyShortcuts).not.toHaveBeenCalled();
    loaded.resolve({ ...defaultSettings('existing-synthetic-key'), CommandsShown: true });
    await initialization;
    expect(f.controller.getState()).toMatchObject({ ready: true, surface: 'input', visible: true });
    expect(f.platform.applyShortcuts).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ApiKey: 'existing-synthetic-key' }), false, expect.any(Function));
    expect(f.save).not.toHaveBeenCalled();
    expect(f.states.some(state => state.surface === 'setup' && state.visible)).toBe(false);
  });
  it('allows setup only after loading confirms that the vault is absent', async () => {
    const f = fixture(null), loaded = deferred<VaultData | null>();
    f.load.mockReturnValueOnce(loaded.promise);
    const initialization = f.controller.initialize();
    f.controller.restore(); await f.controller.command({ type: 'toggleVisibility' });
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' })).rejects.toMatchObject({ code: 'NOTREADY' });
    expect(f.save).not.toHaveBeenCalled(); expect(f.controller.getState().visible).toBe(false);
    loaded.resolve(null); await initialization;
    expect(f.controller.getState()).toMatchObject({ ready: false, surface: 'setup', visible: true });
    expect(f.save).not.toHaveBeenCalled();
    await f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' });
    expect(f.controller.getState().ready).toBe(true); expect(f.run).not.toHaveBeenCalled();
  });
  it('does not expose setup while its legacy-vault notice is still loading', async () => {
    const f = fixture(null), notice = deferred<boolean>();
    f.legacyPasswordVaultExists.mockReturnValueOnce(notice.promise);
    const initialization = f.controller.initialize();
    await vi.waitFor(() => expect(f.legacyPasswordVaultExists).toHaveBeenCalled());
    f.controller.restore();
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-new-key' })).rejects.toMatchObject({ code: 'NOTREADY' });
    expect(f.controller.getState().visible).toBe(false); expect(f.save).not.toHaveBeenCalled();
    notice.resolve(true); await initialization;
    expect(f.controller.getState()).toMatchObject({ surface: 'setup', visible: true, setupLegacyNotice: true });
  });
  it('blocks overlapping setup writes and permits retry after a failed save', async () => {
    const f = fixture(null), saved = deferred<void>(); await f.controller.initialize();
    f.save.mockReturnValueOnce(saved.promise);
    const first = f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-first-key' });
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-overlapping-key' })).rejects.toMatchObject({ code: 'NOTREADY' });
    expect(f.save).toHaveBeenCalledTimes(1);
    const failure = expect(first).rejects.toMatchObject({ code: 'SAVEFAILED' });
    saved.reject(new Error('synthetic write failure')); await failure;
    expect(f.controller.getState()).toMatchObject({ ready: false, surface: 'setup' });
    await f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-retry-key' });
    expect(f.controller.getState()).toMatchObject({ ready: true, error: null });
    expect(f.save.mock.calls.every(([settings]) => settings.ApiKey !== 'synthetic-overlapping-key')).toBe(true);
  });
  it('keeps setup unavailable after a failed vault load and further activation', async () => {
    const f = fixture(), loaded = deferred<VaultData | null>();
    f.load.mockReturnValueOnce(loaded.promise);
    const initialization = f.controller.initialize();
    f.controller.restore(); await f.controller.command({ type: 'toggleVisibility' });
    const failure = expect(initialization).rejects.toThrow('synthetic read failure');
    loaded.reject(new Error('synthetic read failure')); await failure;
    f.controller.restore(); await f.controller.command({ type: 'toggleVisibility' });
    await expect(f.controller.setup({ provider: 'OpenAI', apiKey: 'synthetic-replacement' })).rejects.toMatchObject({ code: 'NOTREADY' });
    expect(f.controller.getState()).toMatchObject({ ready: false, visible: false });
    expect(f.save).not.toHaveBeenCalled(); expect(f.platform.applyShortcuts).not.toHaveBeenCalled();
    expect(f.states.some(state => state.surface === 'setup' && state.visible)).toBe(false);
  });
  it('shows all applied custom shortcuts in the initial commands', async () => {
    const settings = defaultSettings('synthetic-key');
    settings.Capture = { Modifiers: 2, Key: 81 }; settings.Visibility = { Modifiers: 2, Key: 87 };
    settings.Test = { Modifiers: 2, Key: 69 }; settings.SettingsShortcut = { Modifiers: 2, Key: 82 };
    settings.ExitShortcut = { Modifiers: 2, Key: 84 }; settings.InputShortcut = { Modifiers: 2, Key: 89 };
    const f = fixture(settings); await f.controller.initialize();
    const text = f.controller.getState().answer;
    for (const line of ['Ctrl+Q — capture and answer', 'Ctrl+W — show or hide panel', 'Ctrl+E — capture test',
      'Ctrl+R — open settings', 'Ctrl+T — exit app', 'Ctrl+Y — type a question']) expect(text).toContain(line);
    expect(text).not.toContain('Ctrl+Alt+Space'); expect(text).not.toContain('Ctrl+Backspace');
  });
  it('shows the active fallback shortcuts if initial registration fails', async () => {
    const settings = defaultSettings('synthetic-key'); settings.Capture = { Modifiers: 2, Key: 81 };
    const f = fixture(settings); f.applyShortcuts.mockRejectedValueOnce(new Error('synthetic conflict'));
    await f.controller.initialize();
    expect(f.controller.getState().shortcuts.capture).toEqual(defaultSettings('').Capture);
    expect(f.controller.getState().answer).toContain('Ctrl+Alt+Space — capture and answer');
    expect(f.controller.getState().answer).not.toContain('Ctrl+Q');
  });
  it('captures once, blocks a second request, and zeroes the image after answering', async () => {
    const f = fixture(); await f.controller.initialize();
    const pending = f.controller.command({ type: 'capture' });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalledTimes(1));
    await f.controller.command({ type: 'capture' });
    expect(f.platform.captureMonitor).toHaveBeenCalledTimes(1);
    f.outcome.resolve({ text: '42', requestId: 'synthetic-request' }); await pending;
    expect(f.controller.getState()).toMatchObject({ answer: '42', busy: false, visible: true });
    expect(f.jpeg.every(byte => byte === 0)).toBe(true);
  });
  it('uses the panel monitor for typed input and preserves the typed task', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'showInput' });
    const pending = f.controller.command({ type: 'submit', question: '  Explain this diagram  ', includeScreenshot: true });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalled());
    expect(f.platform.monitorForWindow).toHaveBeenCalledOnce(); expect(f.platform.activeMonitor).not.toHaveBeenCalled();
    expect(f.run.mock.calls[0]?.[0]).toMatchObject({ typedQuestion: 'Explain this diagram' });
    f.outcome.resolve({ text: 'Synthetic result', requestId: 'synthetic' }); await pending;
  });
  it('selects the monitor before changing the input surface and restores owned dialogs with Settings', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'showInput' });
    f.platform.monitorForWindow = vi.fn(() => {
      expect(f.controller.getState().surface).toBe('input');
      return { x: -1600, y: 0, width: 1600, height: 900 };
    });
    const pending = f.controller.command({ type: 'submit', question: 'Synthetic task', includeScreenshot: true });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalled());
    f.outcome.resolve({ text: 'Result', requestId: 'synthetic' }); await pending;
    await f.controller.command({ type: 'settings' }); await f.controller.command({ type: 'toggleVisibility' });
    await f.controller.command({ type: 'settings' });
    expect(f.platform.setOwnedDialogsVisible).toHaveBeenLastCalledWith(expect.any(Buffer), true);
    await f.controller.discardSettings(f.controller.getState().settingsSession); expect(f.platform.closeOwnedDialogs).toHaveBeenCalled();
  });
  it('defers Settings during capture and retains the answer behind Settings', async () => {
    const f = fixture(); await f.controller.initialize();
    const pending = f.controller.command({ type: 'capture' });
    await f.controller.command({ type: 'settings' }); expect(f.controller.getState().surface).toBe('answer');
    await vi.waitFor(() => expect(f.run).toHaveBeenCalled()); expect(f.controller.getState().surface).toBe('settings');
    f.outcome.resolve({ text: 'Retained result', requestId: 'synthetic' }); await pending;
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', answer: 'Retained result' });
    await f.controller.discardSettings(f.controller.getState().settingsSession);
    expect(f.controller.getState()).toMatchObject({ surface: 'answer', answer: 'Retained result' });
  });
  it('exposes key presence only and rolls back shortcuts when Save fails', async () => {
    const f = fixture(); await f.controller.initialize(); await f.controller.command({ type: 'settings' });
    const draft = f.controller.getSettingsDraft(); expect(JSON.stringify(draft)).not.toContain('synthetic-key');
    expect(draft.keyPresence.OpenAI).toBe(true);
    draft.values.Appearance.TextSizePoints = 18; f.save.mockRejectedValueOnce(new Error('private failure'));
    await expect(f.controller.saveSettings(draft)).rejects.toThrow('Previous shortcuts');
    expect(f.platform.applyShortcuts).toHaveBeenCalledTimes(3);
    expect(f.controller.getState()).toMatchObject({ surface: 'settings', appearance: { TextSizePoints: 11 } });
    expect(JSON.stringify(f.controller.getState())).not.toContain('private failure');
  });
  it('cancels on shutdown and releases native resources', async () => {
    const f = fixture(); await f.controller.initialize(); const pending = f.controller.command({ type: 'capture' });
    await vi.waitFor(() => expect(f.run).toHaveBeenCalled());
    f.controller.dispose(); expect(f.run.mock.calls[0]?.[0]?.signal.aborted).toBe(true);
    f.outcome.resolve({ text: 'Ignore after shutdown', requestId: 'synthetic' }); await pending;
    expect(f.platform.dispose).toHaveBeenCalledOnce(); expect(f.jpeg.every(byte => byte === 0)).toBe(true);
  });
});
