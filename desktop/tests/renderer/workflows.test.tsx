// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import { StartupFailure } from '../../src/renderer/StartupFailure';
import { previewBridge } from '../../preview/bridge';
import { fixture } from './fixture';
import { DEFAULT_APPEARANCE, defaultModels, defaultSettings } from '../../src/contracts/defaults';
import { PROVIDERS, type AppState, type HttpResponse, type SettingsDraft } from '../../src/contracts';
import { modelPipeline, rememberModelPipeline } from '../../src/contracts/model-pipelines';
import { commandSchema, settingsDraftSchema } from '../../src/main/validation';
import { createPipelineRunner } from '../../src/pipeline';
import { validateShortcuts } from '../../src/platform/shortcuts';
import { controllerFixture, deferred } from '../main/controller-fixture';
import { canonical, context, envelope, images, StrictTransport } from '../pipeline/fixtures';
import userEvent from '@testing-library/user-event';

afterEach(cleanup);
async function openSettings() { await act(async () => window.sc.command({ type: 'settings' })); await screen.findByRole('combobox', { name: 'Answer mode' }); }
function tab(name: string) { fireEvent.click(screen.getByRole('tab', { name })); }
function disclosure(name: string) { return screen.getByRole('button', { name, expanded: undefined }); }
function disclose(name: string) {
  // Keyboard shortcuts are always visible; other expert sections open from a Collapsible trigger.
  if (name === 'Keyboard shortcuts') return;
  const trigger = disclosure(name);
  if (trigger.getAttribute('aria-expanded') !== 'true') fireEvent.click(trigger);
}
function advanced() { disclose('Advanced model settings'); }
/** jsdom has no Astryx CSS, so check the closed Collapsible state instead of computed visibility. */
function collapsedContent(name: string) {
  const trigger = disclosure(name);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  return document.getElementById(trigger.getAttribute('aria-controls')!)!;
}
function slider(name: string) { return screen.getByRole('slider', { name }); }
function sliderValue(name: string) { return slider(name).getAttribute('aria-valuenow'); }
function setSlider(name: string, target: number) {
  const thumb = slider(name);
  const current = Number(thumb.getAttribute('aria-valuenow'));
  const key = target > current ? 'ArrowRight' : 'ArrowLeft';
  for (let step = 0; step < Math.abs(target - current); step++) fireEvent.keyDown(slider(name), { key });
}
function checkedRadio(name: string) {
  const group = screen.getByRole('radiogroup', { name });
  return within(group).getAllByRole('radio').find(radio => radio.getAttribute('aria-checked') === 'true')?.textContent ?? '';
}
async function renderController(production: ReturnType<typeof controllerFixture>) {
  const driver = fixture();
  production.host.publish = driver.emit;
  const api = production.controller.apiMethods();
  driver.api.getState.mockImplementation(api.getState);
  driver.api.command.mockImplementation(command => api.command(commandSchema.parse(command)));
  driver.api.getSettingsDraft.mockImplementation(api.getSettingsDraft);
  driver.api.saveSettings.mockImplementation(draft => api.saveSettings(settingsDraftSchema.parse(draft)));
  driver.api.discardSettings.mockImplementation(api.discardSettings);
  await production.controller.initialize();
  await production.controller.command({ type: 'toggleVisibility' });
  render(<App />);
  return driver;
}
async function openSettingsFromPanel() {
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  await screen.findByRole('combobox', { name: 'Answer mode' });
}

describe('diagnostic copy', () => {
  const failure = { message: 'Synthetic failure', code: 'ANSWER-NETWORK', reportId: '0123456789ab', hint: 'Check connection', logSaved: true };

  it('copies from the Question panel without changing the draft, scroll or keyboard focus', async () => {
    const driver = fixture({ surface: 'input', platform: 'linux', error: failure });
    driver.api.command.mockResolvedValue('copied');
    render(<App />);
    const input = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Question' });
    fireEvent.change(input, { target: { value: 'Keep this draft' } });
    const answer = screen.getByTestId('answer-text');
    answer.scrollTop = 25;
    const button = screen.getByRole('button', { name: 'Copy diagnostic details' });
    button.focus();
    await userEvent.setup().keyboard('{Enter}');
    expect(driver.api.command).toHaveBeenCalledWith({ type: 'copyDiagnostic', surface: 'input', reportId: failure.reportId });
    expect(await screen.findByText('Copied.')).toBeTruthy();
    expect(document.activeElement).toBe(button);
    expect(input.value).toBe('Keep this draft');
    expect(answer.scrollTop).toBe(25);
  });

  it('reports a failed copy and lets the user retry without losing their Settings edits', async () => {
    const driver = fixture();
    render(<App />);
    await screen.findByTestId('answer-text');
    await openSettings();
    choose('Answer mode', 'Brief');
    await act(async () => driver.emit({ shortcutRecovery: failure }));
    const button = screen.getByRole('button', { name: 'Copy diagnostic details' });
    const user = userEvent.setup();
    button.focus();
    driver.api.command.mockRejectedValueOnce(new Error('Secure clipboard unavailable'));
    await user.keyboard(' ');
    expect((await screen.findByText('Try again.')).closest('[role="status"]')).toBeTruthy();
    driver.api.command.mockResolvedValue('copied');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Diagnostic details copied.')).toBeTruthy();
    expect(driver.api.command).toHaveBeenLastCalledWith({ type: 'copyDiagnostic', surface: 'settings', reportId: failure.reportId });
    expect(document.activeElement).toBe(button);
    expect(screen.getByRole('combobox', { name: 'Answer mode' }).textContent).toBe('Brief');
    expect(driver.getState().settingsDirty).toBe(true);
  });

  it('copies the Linux startup report with keyboard retry and closes on Escape', async () => {
    const { api } = fixture();
    const report = { ...failure, code: 'STARTUP-KEYRING' };
    vi.stubGlobal('scStartup', async () => report);
    try {
      api.command.mockRejectedValueOnce(new Error('Clipboard unavailable')).mockResolvedValueOnce('copied');
      render(<StartupFailure />);
      await screen.findByText(/Code: STARTUP-KEYRING/);
      const user = userEvent.setup();
      const button = screen.getByRole('button', { name: 'Copy diagnostic details' });
      await user.tab();
      expect(document.activeElement).toBe(button);
      await user.keyboard('{Enter}');
      await screen.findByText('Try again.');
      await user.keyboard(' ');
      await screen.findByText('Diagnostic details copied.');
      expect(document.activeElement).toBe(button);
      const copy = { type: 'copyDiagnostic', surface: 'startup', reportId: report.reportId };
      expect(api.command.mock.calls).toEqual([[copy], [copy]]);
      await user.keyboard('{Escape}');
      expect(api.command).toHaveBeenLastCalledWith({ type: 'exit' });
    } finally { vi.unstubAllGlobals(); }
  });
});

function enterModel(name: string, value: string) {
  const model = screen.getByRole('combobox', { name });
  fireEvent.change(model, { target: { value } });
  fireEvent.blur(model);
}
describe('explicit screenshot submission', () => {
  it.each(['shortcut', 'button', 'global'] as const)('sends text with a screenshot once via %s', async path => {
    const driver = fixture({ surface: 'input' }); render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    fireEvent.change(input, { target: { value: 'Explain the current screen.' } }); input.focus(); driver.api.command.mockClear();
    if (path === 'shortcut') fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    else if (path === 'button') fireEvent.click(screen.getByRole('button', { name: 'Send with screenshot' }));
    else await act(async () => { driver.inputAction(true); driver.inputAction(true); });
    expect(driver.api.command).toHaveBeenCalledExactlyOnceWith({ type: 'submit', question: 'Explain the current screen.', includeScreenshot: true });
  });
  it('focuses input without sending when an opening intent arrives from another control', async () => {
    const driver = fixture({ surface: 'input' }); render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    fireEvent.change(input, { target: { value: 'Keep this draft' } }); screen.getByRole('button', { name: 'Settings' }).focus(); driver.api.command.mockClear();
    await act(async () => driver.inputAction(true));
    expect(document.activeElement).toBe(input); expect((input as HTMLInputElement).value).toBe('Keep this draft'); expect(driver.api.command).not.toHaveBeenCalled();
  });
  it('does not submit composition, repeat or extra-modifier Enter events', async () => {
    const driver = fixture({ surface: 'input' }); render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    fireEvent.change(input, { target: { value: 'Keep composing' } }); input.focus(); driver.api.command.mockClear();
    fireEvent.compositionStart(input); fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    await act(async () => driver.inputAction(true)); fireEvent.compositionEnd(input);
    for (const extra of [{ repeat: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true, ...extra });
    expect(driver.api.command).not.toHaveBeenCalled(); expect((input as HTMLInputElement).value).toBe('Keep composing');
  });
});

describe('durable model pipeline choices', () => {
  it.each([
    { priorPreference: false, explicit: false, expected: 'Direct' },
    { priorPreference: false, explicit: true, expected: 'Thorough' },
    { priorPreference: true, explicit: false, expected: 'Direct' },
    { priorPreference: true, explicit: true, expected: 'Thorough' }
  ])('saves $expected on retry with prior preference $priorPreference and explicit choice $explicit', async ({ priorPreference, explicit, expected }) => {
    const original = defaultModels();
    const selected = { ...original, AnswerModel: 'gpt-synthetic-b' };
    const production = controllerFixture({ ...defaultSettings('synthetic-key'), Models: original, CommandsShown: true,
      ModelPipelines: priorPreference ? rememberModelPipeline([], selected, 'Thorough') : [], PipelineMode: 'Thorough' });
    const driver = await renderController(production);
    async function selectModel() {
      await openSettingsFromPanel();
      tab('Models & API'); advanced();
      enterModel('Answer model', selected.AnswerModel);
      expect(checkedRadio('Request pipeline')).toBe('Thorough');
    }

    await selectModel();
    choose('Request pipeline', 'Direct screenshot');
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;
    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await selectModel();
    if (explicit) choose('Request pipeline', 'Thorough');
    fireEvent.click(screen.getByTestId('settings-save'));
    expect((await screen.findByRole('alert')).textContent).toContain('Wait a moment, then try Save again');
    expect(production.save).toHaveBeenCalledOnce();

    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(production.save.mock.calls[0]![0]).toMatchObject({ Models: selected, PipelineMode: 'Direct' });
    expect(production.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true });
    const displayed = checkedRadio('Request pipeline');
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    const saved = production.save.mock.calls[1]![0];
    expect(saved).toMatchObject({ Models: selected, PipelineMode: expected });
    expect(modelPipeline(saved.ModelPipelines, selected)).toBe(expected);
    expect(modelPipeline(saved.ModelPipelines, original)).toBe('Thorough');
    expect(displayed).toBe(expected === 'Direct' ? 'Direct screenshot' : 'Thorough');
    expect(production.run).not.toHaveBeenCalled();
  });
  it('restores separate model preferences after Save/reopen and discards later edits on Back', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API'); advanced();
    const selectModel = (model: string) => { const input = screen.getByRole('combobox', { name: 'Answer model' }); fireEvent.change(input, { target: { value: model } }); fireEvent.blur(input); };
    choose('Request pipeline', 'Direct screenshot');
    selectModel('another-vision-model'); expect(checkedRadio('Request pipeline')).toBe('Thorough');
    selectModel('gpt-6-luna'); expect(checkedRadio('Request pipeline')).toBe('Direct screenshot');
    selectModel('another-vision-model'); choose('Request pipeline', 'Thorough');
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(driver.saved[0]?.pipelineUpdates).toEqual(expect.arrayContaining([
      { Provider: 'OpenAI', AnswerModel: 'gpt-6-luna', PipelineMode: 'Direct' },
      { Provider: 'OpenAI', AnswerModel: 'another-vision-model', PipelineMode: 'Thorough' }
    ]));
    await openSettings(); tab('Models & API'); advanced(); selectModel('gpt-6-luna');
    expect(checkedRadio('Request pipeline')).toBe('Direct screenshot');
    choose('Request pipeline', 'Thorough'); fireEvent.click(screen.getByTestId('settings-back')); await screen.findByTestId('answer-text');
    await openSettings(); tab('Models & API'); advanced(); selectModel('gpt-6-luna');
    expect(checkedRadio('Request pipeline')).toBe('Direct screenshot'); expect(driver.saved).toHaveLength(1);
  });
  it('offers the same two choices on every service', async () => {
    fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API'); advanced();
    for (const provider of PROVIDERS) {
      choose('API service', provider === 'Gemini' ? 'Google Gemini' : provider);
      expect(within(screen.getByRole('radiogroup', { name: 'Request pipeline' })).getAllByRole('radio').map(option => option.textContent)).toEqual(['Thorough', 'Direct screenshot']);
    }
  });
});
function choose(name: string, value: string) {
  const group = screen.queryByRole('radiogroup', { name });
  if (group) { fireEvent.click(within(group).getByRole('radio', { name: value })); return; }
  fireEvent.click(screen.getByRole('combobox', { name }));
  fireEvent.click(screen.getByRole('option', { name: value }));
}
function value(name: string) { return (screen.getByRole('textbox', { name }) as HTMLInputElement).value; }

describe('provider data notices', () => {
  it('describes DeepSeek store: false as a response field', async () => {
    fixture();
    render(<App />);
    await openSettingsFromPanel();
    tab('Models & API');
    choose('API service', 'DeepSeek');
    expect(screen.getByText('Uses stateless Responses. DeepSeek returns store: false in its API responses. Its data retention policies still apply.')).toBeTruthy();
    choose('API service', 'OpenAI');
    expect(screen.getByText('Uses stateless Responses with store: false. Review your provider account data policies before sending sensitive content.')).toBeTruthy();
  });
});

describe('text-only question recovery', () => {
  const original = 'Synthetic input for connection recovery';

  async function sendQuestion(text = original, submitReply?: Promise<void>) {
    const production = controllerFixture();
    const firstResponse = deferred<HttpResponse>();
    const transport = new StrictTransport([() => firstResponse.promise]);
    production.run.mockImplementation(createPipelineRunner({ transport, cropper: production.platform }).run);
    const user = userEvent.setup();
    const driver = await renderController(production);
    production.host.inputAction.mockImplementation(driver.inputAction);
    if (submitReply) {
      const invoke = driver.api.command.getMockImplementation()!;
      driver.api.command.mockImplementation(async command => {
        const result = await invoke(command);
        if (command.type === 'submit') await submitReply;
        return result;
      });
    }
    await user.click(await screen.findByRole('button', { name: 'Question' }));
    await user.type(screen.getByRole('textbox', { name: 'Question' }), text);
    await user.keyboard('{Enter}');
    expect(transport.requests).toHaveLength(1);
    expect(context(transport.payloads[0]!)).toMatchObject({ request_source: 'typed_text', typed_question: text.trim() });
    expect(images(transport.payloads[0]!)).toEqual([]);
    async function fail(code: 'Network' | 'Timeout' | number) {
      if (typeof code === 'number') {
        await act(async () => firstResponse.resolve({ status: code, headers: { 'content-type': 'application/json' }, body: Buffer.from('{}') }));
        return;
      }
      const reason = new Error(text);
      if (code === 'Timeout') reason.name = 'TimeoutError';
      await act(async () => firstResponse.reject(reason));
    }
    return { production, driver, user, transport, fail };
  }

  it.each(['Network', 'Timeout', 408, 504] as const)('recovers the question after %s for one edited text-only retry', async code => {
    const { production, user, transport, fail } = await sendQuestion();
    await fail(code);
    const diagnostic = screen.getByTestId('answer-text').textContent;
    if (typeof code === 'number') {
      expect(diagnostic).toContain('ANSWER-HTTPFAILURE');
      expect(diagnostic).toContain('status ' + code);
    } else expect(diagnostic).toContain('ANSWER-' + code.toUpperCase());
    expect(diagnostic).not.toContain(original);
    await user.click(screen.getByRole('button', { name: 'Question' }));
    const input = screen.getByRole('textbox', { name: 'Question' });
    expect(document.activeElement).toBe(input);
    expect(value('Question')).toHaveLength(original.length);
    expect(value('Question')).toBe(original);
    expect(screen.getByTestId('answer-text').textContent).toBe(diagnostic);
    await user.type(input, ' again');
    expect(transport.requests).toHaveLength(1);
    transport.steps.push(payload => envelope('OpenAI', canonical(payload, 'Edited answer')));
    if (code === 'Network') await user.keyboard('{Enter}');
    else await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByTestId('answer-text').textContent).toBe('Edited answer');
    transport.done();
    expect(context(transport.payloads[1]!)).toMatchObject({ request_source: 'typed_text', typed_question: original + ' again' });
    expect(images(transport.payloads[1]!)).toEqual([]);
    expect(production.platform.captureMonitor).not.toHaveBeenCalled();
    expect(production.save).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe('');
  });

  it('keeps a queued edit when Settings opens before the controller receives the retry', async () => {
    const { production, driver, user, transport, fail } = await sendQuestion();
    await fail('Network');
    await user.click(screen.getByRole('button', { name: 'Question' }));
    await user.type(screen.getByRole('textbox', { name: 'Question' }), ' edited');
    const edited = value('Question');
    const deliver = deferred<void>();
    const invoke = driver.api.command.getMockImplementation()!;
    driver.api.command.mockImplementationOnce(async command => { await deliver.promise; return invoke(command); });
    await user.keyboard('{Enter}');
    expect(driver.api.command.mock.lastCall).toEqual([{ type: 'submit', question: edited, includeScreenshot: false }]);
    const queued = driver.api.command.mock.results.at(-1)!.value;
    await act(async () => production.controller.onAction('settings'));
    await screen.findByRole('combobox', { name: 'Answer mode' });
    await act(async () => { deliver.resolve(); await queued; });
    expect(production.controller.getState()).toMatchObject({ surface: 'settings', busy: false, error: { code: 'ANSWER-NETWORK' } });
    await user.click(screen.getByTestId('settings-back'));
    await user.click(screen.getByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe(edited);
    expect(transport.requests).toHaveLength(1);
    transport.steps.push(payload => envelope('OpenAI', canonical(payload, 'Edited answer')));
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByTestId('answer-text').textContent).toBe('Edited answer');
    transport.done();
    expect(context(transport.payloads[1]!)).toMatchObject({ request_source: 'typed_text', typed_question: edited });
    expect(images(transport.payloads[1]!)).toEqual([]);
    expect(production.platform.captureMonitor).not.toHaveBeenCalled();
  });

  it('keeps the existing behavior for a non-timeout HTTP failure', async () => {
    const { production, user, transport, fail } = await sendQuestion();
    await fail(503);
    expect(screen.getByTestId('answer-text').textContent).toContain('ANSWER-HTTPFAILURE');
    await user.click(screen.getByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe('');
    transport.done();
    expect(production.platform.captureMonitor).not.toHaveBeenCalled();
  });

  it.each(['Settings Back', 'Settings Save', 'Hide'] as const)('respects %s during the request and discards the recovered question with Escape', async action => {
    const draft = '  ' + original + ' ✓  ';
    const { production, user, transport, fail } = await sendQuestion(draft);
    const inSettings = action !== 'Hide';
    await user.click(screen.getByRole('button', { name: inSettings ? 'Settings' : 'Hide' }));
    if (inSettings) await screen.findByRole('combobox', { name: 'Answer mode' });
    const focus = document.activeElement;
    production.host.activate.mockClear();
    await fail('Network');
    expect(production.controller.getState()).toMatchObject({
      surface: inSettings ? 'settings' : 'answer', visible: inSettings,
      error: { code: 'ANSWER-NETWORK' }, busy: false
    });
    expect(production.host.activate).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(focus);
    const reportId = production.controller.getState().error!.reportId;
    if (inSettings) await user.click(screen.getByTestId(action === 'Settings Save' ? 'settings-save' : 'settings-back'));
    else await act(async () => production.controller.onAction('visibility'));
    await user.click(screen.getByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe(draft);
    expect(screen.getByTestId('answer-text').textContent).toContain(reportId);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Question' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe('');
    transport.done();
    expect(production.platform.captureMonitor).not.toHaveBeenCalled();
  });

  it('clears an unrelated shortcut diagnostic after saving Settings', async () => {
    const production = controllerFixture();
    production.applyShortcuts.mockRejectedValueOnce(new Error('Synthetic unavailable shortcut'));
    await renderController(production);
    expect(production.controller.getState().error?.code).toBe('SHORTCUTS-UNEXPECTED');
    await openSettingsFromPanel();
    await userEvent.setup().click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(production.controller.getState().error).toBeNull();
  });

  it.each(['type', 'Tab', 'Hide'] as const)('respects the next keyboard action (%s) when Question reopens before the submit reply', async action => {
    const reply = deferred<void>();
    const { production, user, transport, fail } = await sendQuestion(original, reply.promise);
    await fail('Network');
    await act(async () => production.controller.onAction('input'));
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Question' });
    expect(input.disabled).toBe(true);
    if (action === 'Tab') {
      await user.tab();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Settings' }));
    }
    if (action === 'Hide') await act(async () => production.controller.onAction('visibility'));
    const focus = document.activeElement;
    await act(async () => reply.resolve());
    expect(input.disabled).toBe(false);
    expect(input.value).toBe(original);
    if (action === 'type') {
      expect(document.activeElement).toBe(input);
      await user.keyboard('x');
      expect(input.value).toBe(original + 'x');
    } else expect(document.activeElement).toBe(focus);
    expect(production.controller.getState().visible).toBe(action !== 'Hide');
    expect(transport.requests).toHaveLength(1);
    expect(production.platform.captureMonitor).not.toHaveBeenCalled();
  });

  it('opens an empty Question after exit and restart', async () => {
    const { production, user, transport, fail } = await sendQuestion();
    await fail('Timeout');
    await user.click(screen.getByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe(original);
    const exit = vi.spyOn(production.host, 'exit');
    await user.click(screen.getByRole('button', { name: 'Exit' }));
    expect(exit).toHaveBeenCalledOnce();
    expect(production.save).not.toHaveBeenCalled();
    transport.done();
    // Complete the host's quit before starting a fresh renderer and controller.
    production.controller.dispose();
    cleanup();
    await renderController(controllerFixture());
    await user.click(await screen.findByRole('button', { name: 'Question' }));
    expect(value('Question')).toBe('');
  });

  it('leaves the capture test hidden when the user closes it before the connection fails', async () => {
    const { production, transport, fail } = await sendQuestion();
    await act(async () => production.controller.onAction('test'));
    await act(async () => production.controller.onAction('test'));
    expect(production.controller.getState()).toMatchObject({ surface: 'captureTest', visible: false });
    await fail('Timeout');
    expect(production.controller.getState()).toMatchObject({ surface: 'captureTest', visible: false, error: { code: 'ANSWER-TIMEOUT' } });
    transport.done();
    expect(production.platform.captureMonitor).not.toHaveBeenCalled();
  });

  it('clears the key-free preview input and keeps its diagnostic and retained answer', async () => {
    const preview = controllerFixture(undefined, 'Thorough', 'windows', 'synthetic');
    await renderController(preview);
    await act(async () => preview.controller.onAction('input'));
    const user = userEvent.setup();
    await user.type(await screen.findByRole('textbox', { name: 'Question' }), original);
    await user.keyboard('{Enter}');
    expect(value('Question')).toBe('');
    expect(screen.getByTestId('answer-text').textContent).toContain('APIREQUEST-PREVIEWONLY');
    expect(preview.controller.getState().answer).toBe('Synthetic SC answer');
    expect(preview.run).not.toHaveBeenCalled();
    expect(preview.platform.captureMonitor).not.toHaveBeenCalled();
  });
});

describe('answer and temporary input', () => {
  it('describes the Plasma Capture test action and Escape without displaying Windows bindings', async () => {
    fixture({ platform: 'linux', linuxDesktop: 'plasma', surface: 'captureTest' });
    render(<App />);
    const panel = await screen.findByTestId('answer-text');
    expect(panel.textContent).toContain('Capture test shortcut');
    expect(panel.textContent).toContain('Esc');
    expect(panel.textContent).not.toMatch(/Windows|Ctrl\+/);
  });
  it.each([
    ['Capture screen', { type: 'capture' }], ['Question', { type: 'showInput' }],
    ['Settings', { type: 'settings' }], ['Hide', { type: 'toggleVisibility' }], ['Exit', { type: 'exit' }]
  ])('offers the %s toolbar action on Windows', async (label, command) => {
    const driver = fixture(); render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: label as string }));
    expect(driver.api.command).toHaveBeenCalledWith(command);
  });
  it('copies the shown answer, confirms it briefly and reports a failed copy', async () => {
    const driver = fixture(); render(<App />);
    await screen.findByTestId('answer-text');
    driver.api.command.mockResolvedValueOnce('copied');
    fireEvent.click(screen.getByRole('button', { name: 'Copy answer' }));
    await waitFor(() => expect(driver.api.command).toHaveBeenCalledWith({ type: 'copyAnswer' }));
    expect(await screen.findByText('Answer copied')).toBeTruthy();
    driver.api.command.mockRejectedValueOnce(new Error('private clipboard details'));
    fireEvent.click(screen.getByRole('button', { name: 'Copy answer' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The answer could not be copied. Try again.');
    expect(document.body.textContent).not.toContain('private clipboard details');
  });
  it.each([
    ['an error', { error: { message: 'Synthetic failure', code: 'ANSWER-NETWORK', reportId: '0123456789ab', hint: 'Check connection', logSaved: true } }],
    ['the capture test', { surface: 'captureTest' }],
    ['no answer', { answer: '' }]
  ] as [string, Partial<AppState>][])('disables Copy answer while the panel shows %s', async (_name, state) => {
    fixture(state); render(<App />);
    await screen.findByTestId('answer-text');
    expect(screen.getByRole('button', { name: 'Copy answer' }).matches(':disabled')).toBe(true);
  });
  it('shows a working line only while busy and shortcut keys when there is no answer', async () => {
    const driver = fixture({ answer: '' }); const { container } = render(<App />);
    const answer = await screen.findByTestId('answer-text');
    expect(answer.textContent).toBe('Press Ctrl+Alt+Space to capture your screen, or Ctrl+Enter to ask a question.');
    expect(answer.querySelectorAll('kbd')).toHaveLength(5);
    expect(container.querySelector('.panel-progress')).toBeNull();
    await act(async () => driver.emit({ busy: true }));
    expect(container.querySelector('.panel-progress')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Working…')).toBeTruthy();
  });
  it('keeps controls keyboard reachable, reports action failure safely and blocks requests while busy', async () => {
    const driver = fixture(); const user = userEvent.setup(); render(<App />);
    await screen.findByTestId('answer-text'); await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Capture screen' }));
    driver.api.command.mockRejectedValueOnce(new Error('private native details'));
    fireEvent.click(screen.getByRole('button', { name: 'Capture screen' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Try again');
    expect(document.body.textContent).not.toContain('private native details');
    await act(async () => driver.emit({ busy: true }));
    for (const label of ['Capture screen', 'Question']) expect(screen.getByRole('button', { name: label }).matches(':disabled, [aria-disabled="true"]')).toBe(true);
    for (const label of ['Settings', 'Hide', 'Exit']) expect(screen.getByRole('button', { name: label }).matches(':disabled, [aria-disabled="true"]')).toBe(false);
    expect(screen.getByTestId('answer-text').textContent).toBe('Synthetic SC answer');
  });
  it.each(['', 'Keep this draft'])('activates toolbar buttons with Enter while composing %j without submitting', async (draft) => {
    const driver = fixture({ surface: 'input' }); const user = userEvent.setup();
    driver.api.command.mockResolvedValue(); render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    await waitFor(() => expect(document.activeElement).toBe(input));
    fireEvent.change(input, { target: { value: draft } });
    for (const [label, type] of [['Capture screen', 'capture'], ['Question', 'showInput'], ['Settings', 'settings'], ['Hide', 'toggleVisibility'], ['Exit', 'exit']]) {
      const button = screen.getByRole('button', { name: label });
      button.focus();
      expect(document.activeElement).toBe(button);
      await user.keyboard('{Enter}');
      expect(driver.api.command.mock.calls.at(-1)).toEqual([{ type }]);
      expect((input as HTMLInputElement).value).toBe(draft);
    }
    expect(driver.api.command).toHaveBeenCalledTimes(5);
  });
  it.each(['Question', 'Send'])('submits once when Enter activates %s', async (target) => {
    const driver = fixture({ surface: 'input' }); const user = userEvent.setup(); render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    fireEvent.change(input, { target: { value: 'One question' } });
    (target === 'Question' ? input : screen.getByRole('button', { name: 'Send' })).focus();
    await user.keyboard('{Enter}');
    expect(driver.api.command).toHaveBeenCalledExactlyOnceWith({ type: 'submit', question: 'One question', includeScreenshot: false });
  });
  it('offers Linux window controls even without a tray or global shortcuts', async () => {
    const driver = fixture({ platform: 'linux' } as Partial<AppState>); render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Capture screen' }));
    expect(driver.api.command).toHaveBeenCalledWith({ type: 'capture' });
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(driver.api.command).toHaveBeenCalledWith({ type: 'settings' });
  });
  it('retains a typed question when Linux screen selection fails', async () => {
    const driver = fixture({ platform: 'linux', surface: 'input' });
    let reject!: (reason: Error) => void;
    driver.api.command.mockImplementationOnce(async () => {
      driver.emit({ surface: 'answer', busy: true });
      await new Promise<void>((_resolve, fail) => { reject = fail; });
    });
    render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    fireEvent.change(input, { target: { value: 'synthetic question' } });
    fireEvent.submit(input.closest('form')!);
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Question' })).toBeNull());
    await act(async () => { driver.emit({ surface: 'input', busy: false }); reject(new Error('capture cancelled')); });
    expect((await screen.findByRole('textbox', { name: 'Question' }) as HTMLInputElement).value).toBe('synthetic question');
  });
  it('discloses that Linux windows can appear in recordings', async () => {
    fixture({ platform: 'linux', surface: 'captureTest', captureProtection: 'Failed' } as Partial<AppState>); render(<App />);
    expect((await screen.findByTestId('answer-text')).textContent).toMatch(/appear in recordings/i);
  });
  it('renders selectable plain text, including code and hostile markup, with a temporary composer and inert content', async () => {
    fixture({ answer: '<img src=x onerror=alert(1)>\n<script>throw 1</script>\n  code & text' });
    const { container } = render(<App />);
    const answer = await screen.findByTestId('answer-text');
    expect(answer.textContent).toBe('<img src=x onerror=alert(1)>\n<script>throw 1</script>\n  code & text');
    expect(container.querySelector('img,script')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(6);
    expect(screen.queryByRole('textbox')).toBeNull();
  });
  it('retains the last answer while busy, disables input, and submits once with Enter/Send', async () => {
    const driver = fixture({ surface: 'input' }); render(<App />);
    const input = await screen.findByRole('textbox', { name: 'Question' });
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect((input as HTMLInputElement).maxLength).toBe(4000);
    fireEvent.change(input, { target: { value: '  What is 2 + 2?  ' } });
    fireEvent.submit(input.closest('form')!); fireEvent.submit(input.closest('form')!);
    await waitFor(() => expect(driver.api.command).toHaveBeenCalledWith({ type: 'submit', question: 'What is 2 + 2?', includeScreenshot: false }));
    expect(driver.api.command.mock.calls.filter(([command]) => command.type === 'submit')).toHaveLength(1);
    expect(screen.getByTestId('answer-text').textContent).toBe('Synthetic SC answer');
    await act(async () => driver.emit({ surface: 'input', busy: true }));
    expect((screen.getByRole('textbox', { name: 'Question' }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Send' }).matches(':disabled, [aria-disabled="true"]')).toBe(true);
  });
  it('bounds typed input, ignores whitespace, and clears temporary input on Escape', async () => {
    const driver = fixture({ surface: 'input' }); render(<App />);
    const input = await screen.findByTestId('question-input');
    fireEvent.change(input, { target: { value: 'x'.repeat(4100) } });
    expect((input as HTMLInputElement).value).toHaveLength(4000);
    fireEvent.change(input, { target: { value: '  ' } }); fireEvent.submit(input.closest('form')!);
    expect(driver.api.command).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Escape' });
    await screen.findByTestId('answer-text');
    await act(async () => driver.api.command({ type: 'showInput' }));
    expect(value('Question')).toBe('');
  });
  it('forwards movement, all eight resize edges, Escape and native hover scrolling', async () => {
    const driver = fixture(); render(<App />); const answer = await screen.findByTestId('answer-text');
    fireEvent.mouseDown(answer, { button: 0, altKey: true });
    expect(driver.api.command).toHaveBeenCalledWith({ type: 'beginMove' });
    for (const edge of ['left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right']) {
      fireEvent.mouseDown(screen.getByTestId(`resize-${edge}`), { button: 0 });
      expect(driver.api.command).toHaveBeenCalledWith({ type: 'beginResize', edge });
    }
    answer.scrollTop = 200; await act(async () => driver.scroll(120)); expect(answer.scrollTop).toBeLessThan(200);
    fireEvent.keyDown(answer, { key: 'Escape' }); expect(driver.api.command).toHaveBeenCalledWith({ type: 'escape' });
  });
  it('shows a readable diagnostic and best-effort capture notice without raw HTML', async () => {
    const driver = fixture({ error: { message: 'Request failed', hint: 'Check connection.', code: 'PIPELINE-ANSWER-NETWORK', reportId: 'synthetic-report', logSaved: false } });
    render(<App />); const answer = await screen.findByTestId('answer-text');
    expect(answer.textContent).toContain('PIPELINE-ANSWER-NETWORK'); expect(answer.textContent).toContain('Diagnostic log was not saved.');
    await act(async () => driver.emit({ surface: 'captureTest', captureProtection: 'Failed' }));
    expect(answer.textContent).toContain('Recording exclusion is best effort');
    expect(answer.textContent).toContain('Windows capture exclusion failed');
  });
  it('does not replace a subscribed update with an older initial-state response', async () => {
    const driver = fixture(); let resolve!: (state: AppState) => void;
    driver.api.getState.mockImplementation(() => new Promise((done) => { resolve = done; }));
    render(<App />); const initial = structuredClone(driver.getState());
    await act(async () => driver.emit({ answer: 'Newest answer' }));
    await act(async () => resolve(initial));
    expect(screen.getByTestId('answer-text').textContent).toBe('Newest answer');
  });
});

describe('production Settings save overlap', () => {
  it.each(['Save', 'Back', 'select a service'] as const)('keeps the service field with its owner through a refresh and %s', async action => {
    const user = userEvent.setup();
    const [first, second] = PROVIDERS;
    const initial = { ...defaultSettings('record-one'), CommandsShown: true };
    initial.ProviderKeys[second] = 'record-two';
    const production = controllerFixture(initial);
    const driver = await renderController(production);
    await openSettingsFromPanel();
    choose('Answer mode', 'Brief');
    tab('Models & API');
    choose('API service', second);
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;

    await act(async () => production.controller.onAction('input'));
    await openSettingsFromPanel();
    tab('Models & API');
    const field = screen.getByTestId<HTMLInputElement>('service-key');
    await user.type(field, 'draft');
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(document.activeElement === field).toBe(true);
    expect(screen.getByRole('combobox', { name: 'API service' }).textContent).toBe(second);
    await user.keyboard('-one');
    expect(field.value).toBe('draft-one');
    expect(field.labels?.[0]?.textContent).toContain(first);
    expect(screen.getByLabelText(`Service API key for ${first}`) === field).toBe(true);

    if (action === 'select a service') {
      await user.click(screen.getByRole('switch', { name: 'Show API key' }));
      expect(field.type).toBe('text');
      expect(field.value).toBe('draft-one');
      choose('API service', second);
      expect(field.labels?.[0]?.textContent).toContain(second);
      expect(field.type).toBe('password');
      expect(field.value).toBe('');
      await user.type(field, 'draft-two');
      choose('API service', first);
      expect(field.value).toBe('draft-one');
    }
    await user.click(screen.getByRole('button', { name: action === 'Back' ? 'Back' : 'Save' }));
    await screen.findByTestId('answer-text');
    expect(production.save).toHaveBeenCalledTimes(action === 'Back' ? 1 : 2);
    const selected = action === 'select a service' ? first : second;
    expect(production.save.mock.lastCall![0]).toMatchObject({
      Models: { Provider: selected }, ResponseMode: 'Brief',
      ProviderKeys: { [first]: action === 'Back' ? 'record-one' : 'draft-one', [second]: action === 'select a service' ? 'draft-two' : 'record-two' }
    });
    await openSettingsFromPanel();
    tab('Models & API');
    expect(screen.getByRole('combobox', { name: 'API service' }).textContent).toBe(selected);
    expect(screen.getByTestId<HTMLInputElement>('service-key').value).toBe('');
    expect(production.run).not.toHaveBeenCalled();
  });

  it('honors an explicit choice of the current service while a save is pending', async () => {
    const [first, second] = PROVIDERS;
    const driver = fixture({ surface: 'settings', settingsSaving: true });
    render(<App />);
    await screen.findByRole('combobox', { name: 'Answer mode' });
    tab('Models & API');
    choose('API service', first);
    await act(async () => driver.emit({ settingsSaving: false, settingsRevision: 1, settingsModels: defaultModels(second) }));
    expect(screen.getByRole('combobox', { name: 'API service' }).textContent).toBe(first);
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(driver.saved[0]?.values.Models?.Provider).toBe(first);
  });

  it.each(['typing', 'Escape'] as const)('keeps the instruction editor active for %s when an earlier save changes Answer mode', async action => {
    const user = userEvent.setup();
    const production = controllerFixture({ ...defaultSettings('synthetic-key'), CommandsShown: true,
      ResponseMode: 'Custom', CustomInstruction: 'Original' });
    const driver = await renderController(production);
    await openSettingsFromPanel();
    choose('Answer mode', 'Brief');
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    const { settingsSession } = production.controller.getState();
    const instruction = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Custom instruction' });
    if (action === 'typing') await user.type(instruction, ' before');
    else await user.click(instruction);
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });

    const answerMode = screen.getByRole('combobox', { name: 'Answer mode' });
    expect(answerMode.textContent).toBe('Brief');
    if (action === 'Escape') {
      expect(production.controller.getState().settingsDirty).toBe(false);
      await user.keyboard('{Escape}');
      expect(driver.api.discardSettings).toHaveBeenCalledWith(settingsSession);
      await screen.findByTestId('answer-text');
      expect(production.save).toHaveBeenCalledTimes(1);
      return;
    }
    expect(document.activeElement === instruction).toBe(true);
    await user.keyboard(' and after');
    expect(instruction.value).toBe('Original before and after');
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(answerMode);
    expect(screen.queryByRole('textbox', { name: 'Custom instruction' })).toBeNull();
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0]).toMatchObject({ ResponseMode: 'Brief', CustomInstruction: 'Original before and after' });
  });

  it.each([
    { initial: 'Old instruction', first: '', explicit: false },
    { initial: '', first: 'New instruction', explicit: false },
    { initial: 'Old instruction', first: '', explicit: true }
  ])('validates the current Custom instruction after a save ($initial, $first, explicit=$explicit)', async ({ initial, first, explicit }) => {
    const production = controllerFixture({ ...defaultSettings('synthetic-key'), CommandsShown: true, CustomInstruction: initial });
    const driver = await renderController(production);
    await openSettingsFromPanel();
    choose('Answer mode', 'Custom');
    const instruction = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Custom instruction' });
    fireEvent.change(instruction(), { target: { value: first } });
    choose('Answer mode', 'Brief');
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;
    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    choose('Answer mode', 'Custom');
    if (explicit) {
      fireEvent.change(instruction(), { target: { value: 'Temporary edit' } });
      fireEvent.change(instruction(), { target: { value: initial } });
    }
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    const expected = explicit ? initial : first;
    expect(instruction().value).toBe(expected);
    if (expected) expect(JSON.stringify(production.controller.getState())).not.toContain(expected);
    const registrations = production.applyShortcuts.mock.calls.length;
    fireEvent.click(screen.getByTestId('settings-save'));
    if (expected) {
      await screen.findByTestId('answer-text');
      expect(production.save.mock.calls[1]![0]).toMatchObject({ ResponseMode: 'Custom', CustomInstruction: expected });
    } else {
      expect((await screen.findByRole('alert')).textContent).toContain('Enter a custom instruction');
      expect(document.activeElement).toBe(instruction());
      expect(production.save).toHaveBeenCalledTimes(1);
      expect(production.applyShortcuts).toHaveBeenCalledTimes(registrations);
    }
  });

  it('restores all appearance defaults after an overlapping save', async () => {
    const production = controllerFixture();
    const driver = await renderController(production);
    await openSettingsFromPanel();
    tab('Panel');
    setSlider('Answer text size', 24);
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;
    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    tab('Panel');
    setSlider('Answer text size', 18);
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(production.save.mock.calls[0]![0].Appearance.TextSizePoints).toBe(24);
    fireEvent.click(screen.getByRole('button', { name: 'Restore appearance' }));
    expect(sliderValue('Answer text size')).toBe(String(DEFAULT_APPEARANCE.TextSizePoints));
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0].Appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it('rejects a stored fractional Text size with a field error instead of a generic Save failure', async () => {
    const production = controllerFixture({ ...defaultSettings('synthetic-key'), Appearance: { ...DEFAULT_APPEARANCE, TextSizePoints: 12.5 } });
    await renderController(production);
    await openSettingsFromPanel();
    tab('Updates');
    fireEvent.click(screen.getByTestId('settings-save'));
    expect((await screen.findByRole('alert')).textContent).toBe('Set the text size to a whole number between 8 and 28 points.');
    await waitFor(() => expect(document.activeElement).toBe(slider('Answer text size')));
    expect(production.save).not.toHaveBeenCalled();
  });

  it('uses the reasoning suggestion for a legacy vault with an implicit process token limit', async () => {
    const initial = { ...defaultSettings('synthetic-key'), CommandsShown: true, Models: null };
    const production = controllerFixture(initial, 'Direct');
    await renderController(production);
    await openSettingsFromPanel();
    tab('Models & API'); advanced();
    const budget = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Answer output token limit' });
    expect(budget.value).toBe('');
    choose('DeepSeek reasoning', 'High');
    expect(budget.value).toBe('16000');
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[0]![0].Models).toMatchObject({ Provider: 'DeepSeek', Thinking: 'High', AnswerTokenLimit: 16000 });
  });

  it('keeps the earlier custom instruction on an appearance-only retry', async () => {
    const original = { ...defaultSettings('synthetic-key'), CommandsShown: true,
      ResponseMode: 'Custom' as const, CustomInstruction: '  original instruction  ' };
    const production = controllerFixture(original);
    const driver = await renderController(production);
    await openSettingsFromPanel();
    fireEvent.change(screen.getByRole('textbox', { name: 'Custom instruction' }), { target: { value: '  new instruction  ' } });
    const write = production.delaySave(); fireEvent.click(screen.getByTestId('settings-save')); await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    expect(value('Custom instruction')).toBe(original.CustomInstruction);
    tab('Panel');
    setSlider('Answer text size', 18);
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(production.save.mock.calls[0]![0].CustomInstruction).toBe('new instruction');
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0]).toMatchObject({ CustomInstruction: 'new instruction', Appearance: { TextSizePoints: 18 } });
  });

  it('keeps the new dirty draft when a late Back arrives from the previous session', async () => {
    const production = controllerFixture();
    const driver = await renderController(production);
    const discard = production.controller.apiMethods().discardSettings;
    const delivery = deferred<void>();
    driver.api.discardSettings.mockImplementationOnce(async (...args) => { await delivery.promise; await discard(...args); });
    await openSettingsFromPanel();
    fireEvent.click(screen.getByTestId('settings-back'));

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    choose('Answer mode', 'Brief');
    const { settingsSession } = production.controller.getState();
    await act(async () => { delivery.resolve(); await driver.api.discardSettings.mock.results[0]!.value; });

    expect(production.controller.getState()).toMatchObject({ surface: 'settings', settingsSession, settingsDirty: true });
    expect(screen.getByRole('combobox', { name: 'Answer mode' }).textContent).toBe('Brief');
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[0]![0].ResponseMode).toBe('Brief');
  });

  it.each(['start recording', 'stop recording', 'edit'] as const)('ignores a delayed %s command from the previous Settings session', async action => {
    const production = controllerFixture();
    const driver = await renderController(production);
    const command = production.controller.apiMethods().command;
    const deliver = deferred<void>();
    const captureShortcut = () => screen.getByRole('textbox', { name: 'Capture and answer shortcut' });
    await openSettingsFromPanel();
    const oldSession = production.controller.getState().settingsSession;
    if (action !== 'edit') disclose('Keyboard shortcuts');
    if (action === 'stop recording') await act(async () => { fireEvent.focus(captureShortcut()); });
    driver.api.command.mockImplementationOnce(async value => {
      await deliver.promise;
      await command(commandSchema.parse(value));
    });
    if (action === 'edit') choose('Answer mode', 'Brief');
    else if (action === 'start recording') fireEvent.focus(captureShortcut());
    else fireEvent.blur(captureShortcut());
    const lateCommand = driver.api.command.mock.lastCall![0];
    const delayed = driver.api.command.mock.results.at(-1)!.value;
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    const session = production.controller.getState().settingsSession;
    expect(session).toBeGreaterThan(oldSession);
    disclose('Keyboard shortcuts');
    if (action === 'stop recording') {
      await act(async () => { fireEvent.focus(captureShortcut()); });
      expect(production.applyShortcuts).toHaveBeenLastCalledWith(expect.any(Object), true, production.controller.onAction);
    }
    production.applyShortcuts.mockClear();

    await act(async () => { deliver.resolve(); await delayed; });
    expect(production.applyShortcuts).not.toHaveBeenCalled();
    expect(production.controller.getState()).toMatchObject({ settingsSession: session, settingsDirty: false, settingsSaving: true });
    expect(lateCommand).toMatchObject({ session: oldSession });

    choose('Answer mode', 'Summarize');
    if (action !== 'stop recording') {
      await act(async () => { fireEvent.focus(captureShortcut()); });
      expect(production.applyShortcuts).toHaveBeenCalledExactlyOnceWith(expect.any(Object), true, production.controller.onAction);
    }
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(production.controller.getState()).toMatchObject({ surface: 'settings', settingsSession: session, settingsDirty: true, settingsSaving: false });
    expect(production.controller.canInstallUpdate()).toBe(false);
    await act(async () => { fireEvent.blur(captureShortcut()); });
    expect(production.applyShortcuts).toHaveBeenLastCalledWith(expect.objectContaining({ ResponseMode: action === 'edit' ? 'Brief' : 'Default' }), false,
      production.controller.onAction);
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0].ResponseMode).toBe('Summarize');
  });

  it.each([
    { edit: 'a freed Question chord', label: 'Type a question shortcut' },
    { edit: 'a freed visibility chord', label: 'Show or hide panel shortcut' },
    { edit: 'Restore shortcuts', label: null }
  ])('applies $edit after an overlapping shortcut save', async ({ label }) => {
    const original = { ...defaultSettings('synthetic-key'), CommandsShown: true };
    const production = controllerFixture(original);
    production.platform.applyShortcuts = async settings => { validateShortcuts(settings); };
    const driver = await renderController(production);
    await openSettingsFromPanel(); disclose('Keyboard shortcuts');
    const capture = screen.getByRole('textbox', { name: 'Capture and answer shortcut' });
    fireEvent.focus(capture);
    fireEvent.keyDown(capture, { key: 'F9', code: 'F9', ctrlKey: true });
    const write = production.delaySave(); fireEvent.click(screen.getByTestId('settings-save')); await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    choose('Answer mode', 'Summarize');
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    const changedCapture = { Modifiers: 2, Key: 120 };
    expect(production.save.mock.calls[0]![0].Capture).toEqual(changedCapture);

    disclose('Keyboard shortcuts');
    const displayedCapture = value('Capture and answer shortcut');
    let recorded: string | undefined;
    if (label) {
      const shortcut = screen.getByRole<HTMLInputElement>('textbox', { name: label });
      await act(async () => fireEvent.focus(shortcut));
      await act(async () => fireEvent.keyDown(shortcut, { key: ' ', code: 'Space', ctrlKey: true, altKey: true }));
      recorded = shortcut.value;
    } else {
      fireEvent.click(screen.getByRole('button', { name: 'Restore shortcuts' }));
    }
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0]).toMatchObject({ ResponseMode: 'Summarize',
      Capture: label ? changedCapture : original.Capture,
      InputShortcut: label === 'Type a question shortcut' ? original.Capture : original.InputShortcut,
      Visibility: label === 'Show or hide panel shortcut' ? original.Capture : original.Visibility });
    expect(displayedCapture).toBe('Ctrl+F9');
    if (label) expect(recorded).toBe('Ctrl+Alt+Space');
  });

  it.each([
    { edit: 'service only', answer: 'synthetic-saved-answer', vision: 'synthetic-saved-vision' },
    { edit: 'answer model', answer: 'synthetic-edited-answer', vision: 'synthetic-saved-vision' },
    { edit: 'default screen-reading model', answer: 'synthetic-saved-answer', vision: 'deepseek-flash' }
  ])('merges a retry after both drafts select DeepSeek with a newer edit to $edit', async ({ edit, answer, vision }) => {
    const original = defaultSettings('synthetic-openai-key');
    original.CommandsShown = true;
    original.ProviderKeys.DeepSeek = 'synthetic-previous-key';
    const production = controllerFixture(original);
    const driver = await renderController(production);
    await openSettingsFromPanel();
    choose('Answer mode', 'Brief');
    tab('Models & API'); advanced();
    choose('API service', 'DeepSeek');
    enterModel('Answer model', 'synthetic-saved-answer');
    enterModel('Screen-reading model', 'synthetic-saved-vision');
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-replacement-key' } });
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    tab('Models & API'); advanced();
    choose('API service', 'DeepSeek');
    if (edit === 'answer model') enterModel('Answer model', answer);
    if (edit === 'default screen-reading model') {
      fireEvent.click(screen.getByRole('button', { name: 'Screen-reading model suggestions' }));
      fireEvent.click(screen.getByRole('option', { name: 'deepseek-flash' }));
    }
    tab('Panel');
    setSlider('Answer text size', 16);
    fireEvent.click(screen.getByTestId('settings-save'));
    expect((await screen.findByRole('alert')).textContent).toContain('Wait a moment, then try Save again');
    expect(production.save).toHaveBeenCalledOnce();

    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(production.save.mock.calls[0]![0].Models).toMatchObject({ Provider: 'DeepSeek', AnswerModel: 'synthetic-saved-answer', VisionModel: 'synthetic-saved-vision' });
    tab('Models & API');
    const displayed = {
      AnswerModel: screen.getByRole<HTMLInputElement>('combobox', { name: 'Answer model' }).value,
      VisionModel: screen.getByRole<HTMLInputElement>('combobox', { name: 'Screen-reading model' }).value
    };
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0]).toMatchObject({
      Models: { Provider: 'DeepSeek', AnswerModel: answer, VisionModel: vision }, ResponseMode: 'Brief',
      Appearance: { ...original.Appearance, TextSizePoints: 16 }, ApiKey: 'synthetic-replacement-key',
      ProviderKeys: { OpenAI: 'synthetic-openai-key', DeepSeek: 'synthetic-replacement-key' }
    });
    expect(displayed).toEqual({ AnswerModel: answer, VisionModel: vision });
    expect(production.run).not.toHaveBeenCalled();
  });

  it.each([
    { saved: 24000, explicit: undefined, expected: 24000 },
    { saved: 8000, explicit: undefined, expected: 8000 },
    { saved: 24000, explicit: '12000', expected: 12000 },
    { saved: null, explicit: undefined, expected: 16000 }
  ])('uses a $expected token limit after overlapping a save of $saved with a reasoning edit', async ({ saved, explicit, expected }) => {
    const original = { ...defaultSettings('synthetic-key'), CommandsShown: true };
    original.ProviderKeys.DeepSeek = 'synthetic-deepseek-key';
    const production = controllerFixture(original);
    const driver = await renderController(production);
    await openSettingsFromPanel(); tab('Models & API'); advanced(); choose('API service', 'DeepSeek');
    if (saved !== null) fireEvent.change(screen.getByRole('spinbutton', { name: 'Answer output token limit' }), { target: { value: String(saved) } });
    const write = production.delaySave(); fireEvent.click(screen.getByTestId('settings-save')); await write.started;
    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel(); tab('Models & API'); advanced(); choose('API service', 'DeepSeek');
    choose('DeepSeek reasoning', 'High');
    const budget = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Answer output token limit' });
    expect(budget.value).toBe('16000');
    if (explicit) fireEvent.change(budget, { target: { value: explicit } });
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(budget.value).toBe(String(expected));
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0].Models).toMatchObject({ Thinking: 'High', AnswerTokenLimit: expected });
  });

  it.each([
    { originalService: 'OpenAI', saved: null, expected: 16000 },
    { originalService: 'DeepSeek', saved: 8000, expected: 8000 }
  ] as const)('shows $expected for a reasoning edit after a $originalService draft inherits the previous save', async ({ originalService, saved, expected }) => {
    const original = { ...defaultSettings('synthetic-key'), CommandsShown: true,
      Models: { ...defaultModels(originalService), AnswerTokenLimit: saved } };
    original.ProviderKeys.DeepSeek = 'synthetic-deepseek-key';
    const production = controllerFixture(original);
    const driver = await renderController(production);
    await openSettingsFromPanel(); choose('Answer mode', 'Brief'); tab('Models & API');
    if (originalService === 'OpenAI') choose('API service', 'DeepSeek');
    const write = production.delaySave(); fireEvent.click(screen.getByTestId('settings-save')); await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(production.save.mock.calls[0]![0].Models).toMatchObject({ Provider: 'DeepSeek', AnswerTokenLimit: saved });
    tab('Models & API'); advanced(); choose('DeepSeek reasoning', 'High');
    expect(screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Answer output token limit' }).value).toBe(String(expected));
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0].Models).toMatchObject({ Provider: 'DeepSeek', Thinking: 'High', AnswerTokenLimit: expected });
  });

  it('validates an appearance-only retry against the service committed by the earlier save', async () => {
    const pro = { ...defaultModels('DeepSeek'), AnswerModel: 'deepseek-v4-pro' };
    const original = { ...defaultSettings('synthetic-deepseek-key'), Models: pro, CommandsShown: true };
    original.ProviderKeys.OpenAI = 'synthetic-openai-key';
    const production = controllerFixture(original);
    const driver = await renderController(production);

    await openSettingsFromPanel(); tab('Models & API'); advanced();
    choose('Request pipeline', 'Direct screenshot');
    choose('API service', 'OpenAI');
    const write = production.delaySave(); fireEvent.click(screen.getByTestId('settings-save')); await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel(); tab('Panel');
    setSlider('Answer text size', 18);
    await act(async () => { write.resolve(); await driver.api.saveSettings.mock.results[0]!.value; });
    expect(modelPipeline(production.save.mock.calls[0]![0].ModelPipelines, pro)).toBe('Direct');

    tab('Models & API');
    const displayedService = screen.getByRole('combobox', { name: 'API service' }).textContent;
    fireEvent.click(screen.getByTestId('settings-save'));
    await waitFor(() => {
      expect(screen.queryByRole('alert')?.textContent ?? '').not.toContain('text answering only');
      expect(production.save).toHaveBeenCalledTimes(2);
    });
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0]).toMatchObject({ Models: defaultModels(), PipelineMode: 'Thorough',
      Appearance: { TextSizePoints: 18 }, ApiKey: 'synthetic-openai-key' });
    expect(displayedService).toBe('OpenAI');
  });

  it.each([
    { field: 'Visibility', label: 'Show or hide panel shortcut' },
    { field: 'Capture', label: 'Capture and answer shortcut' }
  ] as const)('returns from Settings and restores the saved $field shortcut once it becomes available', async ({ field, label }) => {
    const original = { ...defaultSettings('synthetic-key'), CommandsShown: true };
    const production = controllerFixture(original);
    const savedBinding = original[field];
    let occupied = false;
    let registered: typeof savedBinding | null = null;
    production.platform.applyShortcuts = async (settings, recording) => {
      const binding = recording && field === 'Capture' ? null : settings[field];
      if (occupied && binding?.Key === savedBinding.Key && binding.Modifiers === savedBinding.Modifiers)
        throw new Error('Synthetic occupied shortcut');
      registered = binding;
    };
    const driver = await renderController(production);
    await act(async () => {
      const answering = production.controller.command({ type: 'submit', question: 'Synthetic question', includeScreenshot: false });
      production.outcome.resolve({ text: 'Retained answer', requestId: 'synthetic' });
      await answering;
    });
    await openSettingsFromPanel();
    disclose('Keyboard shortcuts');
    const edited = screen.getByRole('textbox', { name: label });
    fireEvent.focus(edited);
    fireEvent.keyDown(edited, { key: 'F9', code: 'F9', keyCode: 120, ctrlKey: true, shiftKey: true });
    const write = production.delaySave(); fireEvent.click(screen.getByTestId('settings-save')); await write.started;
    expect(registered).toEqual({ Key: 120, Modifiers: 6 });

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    choose('Answer mode', 'Brief');
    disclose('Keyboard shortcuts');
    const recording = screen.getByRole('textbox', { name: label });
    await act(async () => fireEvent.focus(recording));
    expect((recording as HTMLInputElement).value).toContain('Listening');
    occupied = true;
    await act(async () => {
      write.reject(new Error('Synthetic storage failure'));
      await Promise.allSettled([driver.api.saveSettings.mock.results[0]!.value]);
    });
    expect(production.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true, answer: 'Retained answer' });
    expect(production.controller.getSettingsDraft().values[field]).toEqual(savedBinding);
    if (field === 'Visibility') {
      expect((await screen.findByRole('alert')).textContent).toMatch(/SHORTCUTS-RESTOREFAILED.*report [\da-f]{12}/);
      occupied = false;
    }

    fireEvent.click(screen.getByTestId('settings-back'));
    expect((await screen.findByTestId('answer-text')).textContent).toBe('Retained answer');
    if (field === 'Capture') {
      expect(registered).toBeNull();
      expect(screen.getByRole('alert').textContent).toContain('Restart SC');
      await openSettingsFromPanel();
      expect((await screen.findByRole('alert')).textContent).toMatch(/SHORTCUTS-RESTOREFAILED.*report [\da-f]{12}/);
      occupied = false;
      fireEvent.click(screen.getByTestId('settings-back'));
      expect((await screen.findByTestId('answer-text')).textContent).toBe('Retained answer');
    }
    expect(registered).toEqual(savedBinding);
    expect(production.controller.getState()).toMatchObject({ shortcutRecovery: null, settingsDirty: false, error: null });
    expect(production.save).toHaveBeenCalledOnce();
  });

  it.each(['succeeds', 'fails'])('offers a busy retry before the earlier provider key write %s', async outcome => {
    const production = controllerFixture();
    const driver = await renderController(production);
    await openSettingsFromPanel();
    tab('Models & API');
    choose('API service', 'DeepSeek');
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-pending-key' } });
    const write = production.delaySave();
    fireEvent.click(screen.getByTestId('settings-save'));
    await write.started;

    await act(async () => production.controller.onAction('input'));
    await screen.findByRole('textbox', { name: 'Question' });
    await openSettingsFromPanel();
    choose('Answer mode', 'Summarize');
    tab('Models & API');
    choose('API service', 'DeepSeek');
    const key = screen.getByTestId<HTMLInputElement>('service-key');
    production.applyShortcuts.mockClear();
    fireEvent.click(screen.getByTestId('settings-save'));
    expect((await screen.findByRole('alert')).textContent).toContain('Wait a moment, then try Save again');
    expect(key.value).toBe('');
    expect(key.getAttribute('aria-invalid')).not.toBe('true');
    expect(production.save).toHaveBeenCalledOnce();
    expect(production.applyShortcuts).not.toHaveBeenCalled();
    expect(production.controller.getState()).toMatchObject({ surface: 'settings', settingsDirty: true });
    tab('Answer & shortcuts');
    expect(screen.getByRole('combobox', { name: 'Answer mode' }).textContent).toBe('Summarize');
    expect((screen.getByTestId('settings-back') as HTMLButtonElement).disabled).toBe(false);
    choose('Answer mode', 'Brief');
    tab('Models & API');

    await act(async () => {
      if (outcome === 'succeeds') write.resolve();
      else write.reject(new Error('Synthetic storage failure'));
      await Promise.allSettled([driver.api.saveSettings.mock.results[0]!.value]);
    });
    expect(screen.getByTestId<HTMLInputElement>('service-key').value).toBe('');
    expect(JSON.stringify(production.controller.getSettingsDraft())).not.toContain('synthetic-pending-key');
    expect(JSON.stringify(production.controller.getState())).not.toContain('synthetic-pending-key');
    if (outcome === 'succeeds') {
      expect(screen.getByText('A key is saved for this service.')).toBeTruthy();
      fireEvent.click(screen.getByTestId('settings-save'));
    } else {
      fireEvent.click(screen.getByTestId('settings-save'));
      expect((await screen.findByRole('alert')).textContent).toBe('Enter an API key for the selected service.');
      expect(document.activeElement).toBe(screen.getByTestId('service-key'));
      expect(screen.getByTestId('service-key').getAttribute('aria-invalid')).toBe('true');
      expect(production.save).toHaveBeenCalledOnce();
      fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-new-key' } });
      fireEvent.click(screen.getByTestId('settings-save'));
    }
    await screen.findByTestId('answer-text');
    expect(production.save.mock.calls[1]![0]).toMatchObject({ ResponseMode: 'Brief', Models: { Provider: 'DeepSeek' },
      ProviderKeys: { OpenAI: 'synthetic-key', DeepSeek: outcome === 'succeeds' ? 'synthetic-pending-key' : 'synthetic-new-key' } });
    expect(production.run).not.toHaveBeenCalled();
  });
});

describe('service and key setup', () => {
  it('keeps the service and key draft when leaving the example without sending bridge commands', async () => {
    const driver = fixture({ surface: 'setup' });
    const user = userEvent.setup();
    render(<App />);
    const service = await screen.findByRole('combobox', { name: 'API service' });
    await user.click(service);
    await user.click(screen.getByRole('option', { name: 'DeepSeek' }));
    await user.type(screen.getByLabelText('DeepSeek API key'), 'synthetic-draft');

    await user.click(screen.getByRole('button', { name: 'Try an example' }));
    const title = screen.getByRole('heading', { name: 'Offline example' });
    expect(document.activeElement).toBe(title);
    expect(screen.queryByLabelText('DeepSeek API key')).toBeNull();
    await user.keyboard('{Escape>}');
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'API service' }), { key: 'Escape', repeat: true });
    await user.keyboard('{/Escape}');
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'API service' }));
    expect(screen.getByLabelText<HTMLInputElement>('DeepSeek API key').value).toBe('synthetic-draft');

    expect(driver.api.command).not.toHaveBeenCalled();
    expect(driver.api.setup).not.toHaveBeenCalled();
    expect(driver.api.update).not.toHaveBeenCalled();
    expect(driver.api.saveSettings).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(driver.api.setup).toHaveBeenCalledExactlyOnceWith({ provider: 'DeepSeek', apiKey: 'synthetic-draft' });
  });

  it('closes the service menu before idle Escape exits setup', async () => {
    const driver = fixture({ surface: 'setup' });
    const user = userEvent.setup();
    render(<App />);
    const service = await screen.findByRole('combobox', { name: 'API service' });
    service.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox', { name: 'API service' })).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(service);
    expect(driver.api.command).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(driver.api.command).toHaveBeenCalledExactlyOnceWith({ type: 'exit' });
  });
  it('exits setup when Cancel is pressed while idle', async () => {
    const driver = fixture({ surface: 'setup' });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(driver.api.command).toHaveBeenCalledExactlyOnceWith({ type: 'exit' });
  });
  it('ignores document Escape until a pending setup save succeeds', async () => {
    const driver = fixture({ surface: 'setup' });
    let resolve!: () => void;
    driver.api.setup.mockImplementationOnce(async () => {
      await new Promise<void>((done) => { resolve = done; });
      driver.emit({ surface: 'answer' });
    });
    render(<App />);
    const key = await screen.findByTestId('setup-key');
    fireEvent.change(key, { target: { value: 'synthetic-setup-key' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('button', { name: 'Saving…' }).getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('button', { name: 'Cancel' }).getAttribute('aria-disabled')).toBe('true');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(driver.api.command).not.toHaveBeenCalled();
    const setup = screen.getByRole('region', { name: 'Set up SC' });
    expect(screen.getByRole('button', { name: 'Saving…' }).getAttribute('aria-disabled')).toBe('true');
    const busyRegion = key.closest('[aria-busy="true"]');
    expect(setup.contains(busyRegion)).toBe(true);
    expect(busyRegion?.contains(screen.getByRole('combobox', { name: 'API service' }))).toBe(true);

    await act(async () => resolve());
    await screen.findByTestId('answer-text');
    expect(screen.queryByRole('region', { name: 'Set up SC' })).toBeNull();
    expect(driver.api.command).not.toHaveBeenCalled();
  });
  it('describes the Linux key field with the keyring prerequisite', async () => {
    fixture({ surface: 'setup', platform: 'linux' }); render(<App />);
    const key = await screen.findByLabelText('OpenAI API key');
    const descriptions = key.getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent);

    expect(descriptions).toContain('Unlock your desktop keyring before saving.');
    expect(screen.getByText(/SC windows can appear in recordings and screen shares/)).toBeTruthy();
  });
  it('defaults to OpenAI, shows migration notice and requires a key before local Save', async () => {
    const driver = fixture({ surface: 'setup', setupLegacyNotice: true }); render(<App />);
    const input = await screen.findByTestId('setup-key');
    expect(screen.getByRole('note').textContent).toContain('old file will be left unchanged');
    expect(screen.getByRole('combobox', { name: 'API service' }).textContent).toBe('OpenAI');
    expect((input as HTMLInputElement).type).toBe('password');
    expect(screen.getByText(/without contacting the service or checking access/)).toBeTruthy();
    fireEvent.submit(input.closest('form')!);
    const error = screen.getByText('Enter your OpenAI API key without line breaks or control characters.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    expect(document.activeElement).toBe(input);
    expect(driver.api.setup).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '  synthetic-setup-key  ' } });
    expect(input.getAttribute('aria-invalid')).not.toBe('true');
    expect(error.isConnected).toBe(false);
    fireEvent.submit(input.closest('form')!);
    await waitFor(() => expect(driver.api.setup).toHaveBeenCalledWith({ provider: 'OpenAI', apiKey: 'synthetic-setup-key' }));
    expect(driver.api.command).not.toHaveBeenCalled(); expect(driver.api.getSettingsDraft).not.toHaveBeenCalled();
  });
  it('marks a key with control characters invalid without attempting storage', async () => {
    const driver = fixture({ surface: 'setup' }); render(<App />);
    const key = await screen.findByTestId('setup-key');
    fireEvent.change(key, { target: { value: 'synthetic\u007fkey' } });
    fireEvent.submit(key.closest('form')!);
    expect(key.getAttribute('aria-invalid')).toBe('true');
    const error = screen.getByText(/without line breaks or control characters/);
    expect(key.getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    expect(driver.api.setup).not.toHaveBeenCalled();
  });
  it.each(PROVIDERS)('saves the selected %s service and its key without requesting Settings or updates', async (provider) => {
    const driver = fixture({ surface: 'setup' }); render(<App />); const key = await screen.findByTestId('setup-key');
    choose('API service', provider === 'Gemini' ? 'Google Gemini' : provider);
    fireEvent.change(key, { target: { value: '  synthetic-service-key  ' } });
    fireEvent.submit(key.closest('form')!);
    await waitFor(() => expect(driver.api.setup).toHaveBeenCalledExactlyOnceWith({ provider, apiKey: 'synthetic-service-key' }));
    expect(driver.api.getSettingsDraft).not.toHaveBeenCalled(); expect(driver.api.update).not.toHaveBeenCalled();
    expect(driver.api.command).not.toHaveBeenCalled();
  });
  it('supports keyboard service selection, then focuses the matching API key', async () => {
    fixture({ surface: 'setup' }); render(<App />);
    const service = await screen.findByRole('combobox', { name: 'API service' });
    await waitFor(() => expect(document.activeElement).toBe(service));
    fireEvent.keyDown(service, { key: 'ArrowDown' }); fireEvent.keyDown(service, { key: 'ArrowDown' }); fireEvent.keyDown(service, { key: 'Enter' });
    const key = screen.getByLabelText('Groq API key'); expect(document.activeElement).toBe(key);
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it.each([
    ['windows', 'The key could not be saved. Try again.'],
    ['linux', 'The key could not be saved. Start or unlock your secure Linux keyring. If Save still fails, restart SC and enter your key again.']
  ] as const)('announces a %s storage failure at the form and retries the same key', async (platform, message) => {
    const driver = fixture({ surface: 'setup', platform }); let reject!: (reason: Error) => void;
    driver.api.setup.mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }));
    render(<App />); const key = await screen.findByTestId('setup-key');
    const form = key.closest('form')!;
    const liveRegion = form.querySelector('[role="alert"]');
    fireEvent.change(key, { target: { value: 'synthetic-secret' } }); fireEvent.submit(form); fireEvent.submit(form);
    expect(driver.api.setup).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('combobox', { name: 'API service' }).matches(':disabled, [aria-disabled="true"]')).toBe(true);
    expect(screen.getByRole('button', { name: 'Saving…' }).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Saving…' }));
    expect(driver.api.setup).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(driver.api.command).not.toHaveBeenCalled();
    await act(async () => reject(new Error('private setup path and credentials')));
    expect(key.getAttribute('aria-invalid')).not.toBe('true');
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe(message);
    expect(alert).toBe(liveRegion);
    expect(alert.parentElement).toBe(form);
    expect(alert.closest('[aria-busy="true"]')).toBeNull();
    const descriptions = key.getAttribute('aria-describedby')?.split(' ');
    expect(descriptions).toContain('setup-privacy');
    expect(descriptions).not.toContain(alert.id);
    expect(document.body.textContent).not.toContain('private setup path and credentials');
    expect(document.body.textContent).not.toContain('synthetic-secret');
    expect((key as HTMLInputElement).value).toBe('synthetic-secret'); expect((key as HTMLInputElement).disabled).toBe(false);
    fireEvent.submit(form); await screen.findByTestId('answer-text');
    expect(driver.api.setup.mock.calls).toEqual([
      [{ provider: 'OpenAI', apiKey: 'synthetic-secret' }],
      [{ provider: 'OpenAI', apiKey: 'synthetic-secret' }]
    ]);
  });
});

describe('settings drafts and protected controls', () => {
  it('starts with expert controls collapsed and retains custom instructions across mode changes', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    expect(screen.queryByRole('textbox', { name: 'Custom instruction' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Capture and answer shortcut' })).toBeTruthy();
    choose('Answer mode', 'Custom');
    fireEvent.change(screen.getByRole('textbox', { name: 'Custom instruction' }), { target: { value: 'Keep this draft.' } });
    choose('Answer mode', 'Brief'); expect(screen.queryByRole('textbox', { name: 'Custom instruction' })).toBeNull();
    choose('Answer mode', 'Custom'); expect(value('Custom instruction')).toBe('Keep this draft.');
    fireEvent.click(screen.getByRole('tab', { name: 'Panel' }));
    const appearanceContent = collapsedContent('Advanced appearance');
    expect(appearanceContent.contains(screen.getByRole('slider', { name: 'Text visibility' }))).toBe(true);
    expect(appearanceContent.contains(screen.getByRole('button', { name: 'Text color' }))).toBe(true);
    expect(driver.saved).toHaveLength(0);
  });
  it('focuses an invalid shortcut from another page', async () => {
    const original = fixture().getDraft();
    const driver = fixture({}, { values: { ...original.values, Capture: { Modifiers: 0, Key: 123 } } });
    render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    expect(screen.getByRole('textbox', { name: 'Capture and answer shortcut' })).toBeTruthy();
    tab('Updates'); fireEvent.click(screen.getByTestId('settings-save'));
    const field = await screen.findByRole('textbox', { name: 'Capture and answer shortcut' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(field.getAttribute('aria-invalid')).toBe('true'); expect(driver.saved).toHaveLength(0);
    fireEvent.blur(field);
    expect(driver.api.command).toHaveBeenLastCalledWith({ type: 'recordShortcut', recording: false, session: driver.getState().settingsSession, focusRevision: driver.getState().settingsFocusRevision });
  });
  it('adapts keyboard navigation to a narrow horizontal tab list', async () => {
    const previousWidth = window.innerWidth;
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 420 });
      fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
      expect(screen.getByRole('tablist').getAttribute('aria-orientation')).toBe('horizontal');
      const first = screen.getByRole('tab', { name: 'Answer & shortcuts' }); first.focus();
      fireEvent.keyDown(first, { key: 'ArrowRight' });
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Panel' }));
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 760 });
      fireEvent(window, new Event('resize'));
      expect(screen.getByRole('tablist').getAttribute('aria-orientation')).toBe('vertical');
    } finally { Object.defineProperty(window, 'innerWidth', { configurable: true, value: previousWidth }); }
  });
  it('keeps hydration, navigation, disclosure and unchanged controls clean', async () => {
    const original = fixture().getDraft();
    const driver = fixture({}, { values: { ...original.values, Models: null, PipelineMode: null } });
    driver.api.chooseColor.mockResolvedValueOnce(null);
    render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    choose('Answer mode', 'Default');
    disclose('Keyboard shortcuts'); fireEvent.click(screen.getByRole('button', { name: 'Restore shortcuts' }));
    tab('Panel'); disclose('Advanced appearance'); fireEvent.click(screen.getByRole('button', { name: 'Restore appearance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Text color' }));
    await waitFor(() => expect(screen.getByTestId('settings-save').matches(':disabled, [aria-disabled="true"]')).toBe(false));
    tab('Models & API');
    expect(disclosure('Advanced model settings').getAttribute('aria-expanded')).toBe('false');
    expect(collapsedContent('Advanced model settings').contains(screen.getByRole('combobox', { name: 'Answer model' }))).toBe(true);
    expect(screen.getByTestId('service-key')).toBeTruthy();
    advanced(); choose('API service', 'OpenAI');
    fireEvent.click(screen.getByRole('switch', { name: 'Show API key' }));
    tab('Updates'); tab('Commands');
    expect(driver.api.command.mock.calls.filter(([command]) => command.type === 'settingsDraftChanged')).toEqual([]);
    expect(driver.getState().settingsDirty).toBe(false); expect(screen.queryByText('Unsaved changes')).toBeNull();
  });
  it('keeps edits during a failed and retried refresh before enabling Save', async () => {
    const driver = fixture({ surface: 'settings' });
    render(<App />);
    await screen.findByRole('combobox', { name: 'Answer mode' });
    choose('Answer mode', 'Custom');
    driver.api.getSettingsDraft.mockRejectedValueOnce(new Error('simulated read failure'));
    await act(async () => driver.emit({ settingsRevision: 1 }));
    const retry = await screen.findByRole('button', { name: 'Try loading again' });
    const save = screen.getByTestId('settings-save');
    expect(save.matches(':disabled, [aria-disabled="true"]')).toBe(true);
    const pending = deferred<SettingsDraft>();
    driver.api.getSettingsDraft.mockImplementationOnce(() => pending.promise);
    fireEvent.click(retry);
    fireEvent.change(screen.getByRole('textbox', { name: 'Custom instruction' }), { target: { value: 'Keep my edit' } });
    const latest = driver.getDraft();
    latest.values.CustomInstruction = 'Earlier save';
    await act(async () => pending.resolve(latest));
    expect(value('Custom instruction')).toBe('Keep my edit');
    fireEvent.click(save); await screen.findByTestId('answer-text');
    expect(driver.saved[0]!.values.CustomInstruction).toBe('Keep my edit');
  });
  it.each([
    { initial: false, movesFocus: false, outcome: 'pending' },
    { initial: false, movesFocus: false, outcome: 'success' },
    { initial: false, movesFocus: false, outcome: 'failure' },
    { initial: true, movesFocus: true, outcome: 'success' },
    { initial: false, movesFocus: true, outcome: 'failure' }
  ])('keeps keyboard focus through Settings load retry (initial=$initial, moves focus=$movesFocus, outcome=$outcome)',
    async ({ initial, movesFocus, outcome }) => {
      const user = userEvent.setup();
      const driver = fixture({ surface: 'settings' });
      const failure = new Error('simulated read failure');
      if (initial) driver.api.getSettingsDraft.mockRejectedValueOnce(failure);
      render(<App />);
      if (!initial) {
        await screen.findByRole('combobox', { name: 'Answer mode' });
        driver.api.getSettingsDraft.mockRejectedValueOnce(failure);
        await act(async () => driver.emit({ settingsRevision: 1 }));
      }
      const retry = await screen.findByRole('button', { name: 'Try loading again' });
      const tabpanel = screen.getByRole('tabpanel');
      tabpanel.focus();
      await user.tab();
      expect(document.activeElement === retry).toBe(true);

      const read = deferred<SettingsDraft>();
      driver.api.getSettingsDraft.mockClear().mockImplementationOnce(() => read.promise);
      await user.keyboard('{Enter}');
      expect(document.activeElement === retry).toBe(true);
      expect(retry.getAttribute('aria-disabled')).toBe('true');
      await user.keyboard('{Enter}[Space]');
      expect(driver.api.getSettingsDraft).toHaveBeenCalledTimes(1);
      if (movesFocus) {
        await user.tab({ shift: true });
        expect(document.activeElement === tabpanel).toBe(true);
      }

      if (outcome === 'success') {
        await act(async () => read.resolve(driver.getDraft()));
        expect(screen.queryByRole('button', { name: 'Try loading again' })).toBeNull();
      } else if (outcome === 'failure') {
        await act(async () => read.reject(failure));
        expect(retry.getAttribute('aria-disabled')).not.toBe('true');
      }
      const expectedFocus = movesFocus ? tabpanel : outcome === 'success' ? screen.getByRole('heading', { name: 'Answer & shortcuts' }) : retry;
      expect(document.activeElement === expectedFocus).toBe(true);
      await user.keyboard('{Escape}');
      await screen.findByTestId('answer-text');
      expect(driver.api.discardSettings).toHaveBeenCalledWith(1);
      if (outcome === 'pending') await act(async () => read.resolve(driver.getDraft()));
    });
  it.each(['Save', 'Back'])('reports actual draft edits once and clears dirty state after successful %s', async (action) => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    choose('Answer mode', 'Brief'); choose('Answer mode', 'Summarize');
    expect(screen.getByText('Unsaved changes')).toBeTruthy();
    expect(driver.getState().settingsDirty).toBe(true);
    expect(driver.api.command.mock.calls.filter(([command]) => command.type === 'settingsDraftChanged').map(([command]) => command)).toEqual([
      { type: 'settingsDraftChanged', dirty: true, session: driver.getState().settingsSession }
    ]);
    fireEvent.click(screen.getByTestId(action === 'Save' ? 'settings-save' : 'settings-back'));
    await screen.findByTestId('answer-text');
    expect(driver.getState().settingsDirty).toBe(false);
    expect(driver.api.command).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'settingsDraftChanged', dirty: false }));
    expect(driver.saved).toHaveLength(action === 'Save' ? 1 : 0);
  });
  it('shows loading, allows Back, and focuses the page heading only after hydration', async () => {
    const driver = fixture({ surface: 'settings' }); let resolve!: (value: SettingsDraft) => void;
    driver.api.getSettingsDraft.mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    render(<App />); await screen.findByText('Loading settings…');
    expect(screen.getByRole('region', { name: 'SC settings' }).getAttribute('aria-busy')).toBe('true');
    expect(screen.getByTestId('settings-save').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByTestId('settings-save')); expect(driver.saved).toHaveLength(0);
    expect(screen.getByTestId('settings-back').matches(':disabled, [aria-disabled="true"]')).toBe(false);
    await waitFor(() => expect(driver.api.getSettingsDraft).toHaveBeenCalledTimes(1));
    await act(async () => resolve({ ...driver.getDraft(), keyUpdates: { OpenAI: 'must-never-hydrate' } }));
    await screen.findByRole('combobox', { name: 'Answer mode' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Answer & shortcuts' })));
    tab('Models & API'); expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('');
    expect(driver.api.command.mock.calls.filter(([command]) => command.type === 'settingsDraftChanged')).toEqual([]);
  });
  it('offers safe loading recovery without dirtying the draft', async () => {
    const driver = fixture({ surface: 'settings' });
    driver.api.getSettingsDraft.mockRejectedValueOnce(new Error('private vault details'));
    render(<App />); await screen.findByText('Settings unavailable.');
    expect(document.body.textContent).not.toContain('private vault details');
    fireEvent.click(screen.getByRole('button', { name: 'Try loading again' }));
    await screen.findByRole('combobox', { name: 'Answer mode' });
    expect(driver.api.getSettingsDraft).toHaveBeenCalledTimes(2); expect(screen.queryByRole('alert')).toBeNull();
    expect(driver.getState().settingsDirty).toBe(false);
  });
  it('uses one tab stop in navigation with valid tab-panel relationships and keyboard traversal', async () => {
    fixture(); const user = userEvent.setup(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    const first = screen.getByRole('tab', { name: 'Answer & shortcuts' }); first.focus();
    expect(screen.getAllByRole('tab').filter((element) => element.tabIndex === 0)).toEqual([first]);
    await user.keyboard('{ArrowDown}');
    const panel = screen.getByRole('tab', { name: 'Panel' }); expect(document.activeElement).toBe(panel);
    expect(panel.getAttribute('aria-selected')).toBe('true');
    const content = screen.getByRole('tabpanel', { name: 'Panel' });
    expect(content.getAttribute('aria-labelledby')).toBe(panel.id); expect(panel.id).not.toMatch(/\s/);
    await user.tab(); expect(document.activeElement).toBe(content);
    await user.tab(); expect(document.activeElement).toBe(screen.getByRole('slider', { name: 'Background transparency' }));
    panel.focus(); await user.keyboard('{End}'); expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Updates' }));
    await user.keyboard('{Home}'); expect(document.activeElement).toBe(first);
  });
  it('takes validation to the affected page and field from another page', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    choose('Answer mode', 'Custom'); tab('Panel'); disclose('Advanced appearance'); fireEvent.click(screen.getByTestId('settings-save'));
    const instruction = await screen.findByRole('textbox', { name: 'Custom instruction' });
    await waitFor(() => expect(document.activeElement).toBe(instruction));
    expect(instruction.getAttribute('aria-invalid')).toBe('true');
    expect(instruction.getAttribute('aria-describedby')).toContain('settings-error');
    expect(driver.saved).toHaveLength(0);
    fireEvent.change(instruction, { target: { value: 'Use short answers.' } }); expect(screen.queryByRole('alert')).toBeNull();
    tab('Models & API'); choose('API service', 'Groq'); tab('Commands'); fireEvent.click(screen.getByTestId('settings-save'));
    const key = await screen.findByTestId('service-key'); await waitFor(() => expect(document.activeElement).toBe(key));
    expect(key.getAttribute('aria-invalid')).toBe('true'); collapsedContent('Advanced model settings');
  });
  it('opens advanced models on validation and focuses the editable ID without losing drafts', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API');
    advanced(); const model = screen.getByRole('combobox', { name: 'Answer model' });
    fireEvent.change(model, { target: { value: 'not a model' } }); fireEvent.blur(model);
    fireEvent.click(disclosure('Advanced model settings'));
    tab('Panel'); disclose('Advanced appearance'); fireEvent.click(screen.getByTestId('settings-save'));
    const invalid = await screen.findByRole('combobox', { name: 'Answer model' });
    await waitFor(() => expect(document.activeElement).toBe(invalid));
    expect(invalid.getAttribute('aria-invalid')).toBe('true'); expect((invalid as HTMLInputElement).value).toBe('not a model');
    expect(disclosure('Advanced model settings').getAttribute('aria-expanded')).toBe('true');
    expect(driver.saved).toHaveLength(0);
  });
  it('discards the previous draft when Back and reopen updates arrive in the same render batch', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Panel'); disclose('Advanced appearance');
    setSlider('Text visibility', 25);
    await act(async () => {
      await driver.api.discardSettings(driver.getState().settingsSession);
      await driver.api.command({ type: 'settings' });
    });
    await waitFor(() => expect(driver.api.getSettingsDraft).toHaveBeenCalledTimes(2));
    tab('Panel'); disclose('Advanced appearance');
    expect(sliderValue('Text visibility')).toBe('100');
    expect(driver.saved).toHaveLength(0);
  });
  it('keeps a newer draft dirty after the previous Settings Save returns', async () => {
    const driver = fixture();
    let finishSave!: () => void;
    driver.api.saveSettings.mockImplementationOnce(() => new Promise(resolve => { finishSave = () => resolve('saved'); }));
    render(<App />);
    await screen.findByTestId('answer-text');
    await openSettings();
    choose('Answer mode', 'Brief');
    fireEvent.click(screen.getByTestId('settings-save'));
    await act(async () => driver.api.command({ type: 'showInput' }));
    await openSettings();
    choose('Answer mode', 'Summarize');

    await act(async () => finishSave());
    expect(screen.getByRole('combobox', { name: 'Answer mode' }).textContent).toBe('Summarize');
    expect(screen.getByText('Unsaved changes')).toBeTruthy();
    expect(driver.getState().settingsDirty).toBe(true);
  });
  it('lets a newer draft use a provider key saved after that draft opened', async () => {
    const driver = fixture();
    render(<App />);
    await screen.findByTestId('answer-text');
    await openSettings();
    choose('Answer mode', 'Brief');
    tab('Models & API');
    choose('API service', 'Groq');
    expect(screen.getByText('No saved key for this service.')).toBeTruthy();

    await act(async () => driver.emit({ settingsKeyPresence: { ...driver.getDraft().keyPresence, Groq: true } }));
    expect(screen.getByText('A key is saved for this service.')).toBeTruthy();
    expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('');
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(driver.saved).toEqual([expect.objectContaining({ keyUpdates: {}, values: expect.objectContaining({ ResponseMode: 'Brief' }) })]);
  });
  it('previews independent opacity and palettes, discards Back, applies Save, and restores defaults', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Panel'); disclose('Advanced appearance');
    setSlider('Background transparency', 50);
    setSlider('Text visibility', 25);
    setSlider('Answer text size', 20);
    choose('Panel color theme', 'Light');
    const preview = screen.getByTestId('appearance-preview');
    expect(preview.style.backgroundColor).toContain('243, 245, 248'); expect(preview.style.backgroundColor).toContain('0.502');
    expect(preview.style.color).toBe('rgba(24, 32, 44, 0.25)'); expect(preview.style.opacity).toBe(''); expect(preview.style.fontSize).toBe('20pt');
    expect(screen.getByRole('region', { name: 'SC settings' }).getAttribute('style')).toBeNull();
    expect(driver.getState().appearance).toEqual(DEFAULT_APPEARANCE);
    fireEvent.click(screen.getByTestId('settings-back')); await screen.findByTestId('answer-text');
    expect(driver.saved).toHaveLength(0);
    await openSettings(); tab('Panel'); disclose('Advanced appearance'); expect(sliderValue('Text visibility')).toBe('100');
    choose('Panel color theme', 'Forest'); fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text'); expect(driver.saved[0]?.values.Appearance.BackgroundColor).toBe('#14251F');
    expect(screen.getByTestId('answer-panel').style.backgroundColor).toContain('0.902');
    await openSettings(); tab('Panel'); disclose('Advanced appearance'); fireEvent.click(screen.getByRole('button', { name: 'Restore appearance' }));
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(driver.saved[1]?.values.Appearance).toEqual(DEFAULT_APPEARANCE);
  });
  it('changes Text size from the keyboard one point at a time and saves it', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Panel');
    const user = userEvent.setup();
    slider('Answer text size').focus();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(sliderValue('Answer text size')).toBe('14');
    expect(slider('Answer text size').getAttribute('aria-valuetext')).toBe('14 pt');
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(driver.saved[0]?.values.Appearance.TextSizePoints).toBe(14);
  });
  it('uses the protected color API, updates only the draft, and handles cancel', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Panel'); disclose('Advanced appearance');
    fireEvent.click(screen.getByRole('button', { name: 'Text color' }));
    await waitFor(() => expect(driver.api.chooseColor).toHaveBeenCalledWith('#F2F3F5'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Text color' }).textContent).toBe('#123456'));
    expect(screen.getByRole('combobox', { name: 'Panel color theme' }).textContent).toBe('Custom');
    expect(driver.getState().appearance.TextColor).toBe('#F2F3F5');
    driver.api.chooseColor.mockResolvedValueOnce(null); fireEvent.click(screen.getByRole('button', { name: 'Text color' }));
    await waitFor(() => expect(driver.api.chooseColor).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Text color' }).textContent).toBe('#123456');
    expect(document.querySelector('input[type=color],select,datalist')).toBeNull();
  });
  it('preserves per-provider model/key/pipeline drafts, keeps saved secrets absent, and clears replacements after Save', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API');
    advanced();
    expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('A key is saved for this service.')).toBeTruthy();
    choose('API service', 'DeepSeek');
    fireEvent.change(screen.getByRole('combobox', { name: 'Answer model' }), { target: { value: 'deepseek-custom' } });
    // Move focus to close editable suggestions, which stay in the same DOM surface.
    fireEvent.blur(screen.getByRole('combobox', { name: 'Answer model' }));
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-deepseek-replacement' } });
    choose('Request pipeline', 'Direct screenshot');
    choose('DeepSeek reasoning', 'High');
    expect((screen.getByRole('spinbutton', { name: 'Answer output token limit' }) as HTMLInputElement).value).toBe('16000');
    choose('API service', 'Groq');
    fireEvent.change(screen.getByRole('combobox', { name: 'Answer model' }), { target: { value: 'custom-groq' } });
    fireEvent.blur(screen.getByRole('combobox', { name: 'Answer model' }));
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-groq-replacement' } });
    choose('API service', 'DeepSeek');
    expect((screen.getByRole('combobox', { name: 'Answer model' }) as HTMLInputElement).value).toBe('deepseek-custom');
    expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('synthetic-deepseek-replacement');
    expect(checkedRadio('Request pipeline')).toContain('Direct');
    expect((screen.getByRole('combobox', { name: 'Screen-reading model' }) as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(driver.saved[0]?.keyUpdates).toEqual({ DeepSeek: 'synthetic-deepseek-replacement', Groq: 'synthetic-groq-replacement' });
    expect(driver.saved[0]?.values.Models?.Thinking).toBe('High');
    await openSettings(); tab('Models & API'); expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('');
  });
  it.each([
    ['Answer model', '{ArrowDown}', 0],
    ['Screen-reading model', '{ArrowUp}', -1],
  ] as const)('keeps an unlisted %s on Enter and still accepts an arrow-selected preset', async (name, arrow, optionIndex) => {
    const user = userEvent.setup();
    fixture();
    render(<App />);
    await screen.findByTestId('answer-text');
    await openSettings();
    tab('Models & API');
    advanced();

    const input = screen.getByRole<HTMLInputElement>('combobox', { name });
    for (const customId of ['vendor/synthetic-model', 'gpt-6']) {
      await user.clear(input);
      await user.type(input, customId);
      expect(input.getAttribute('aria-expanded')).toBe('true');
      // The newly opened list can appear under the pointer without any movement.
      fireEvent.mouseEnter(screen.getAllByRole('option')[0]!);
      await user.keyboard('{Enter}');
      expect(input.value).toBe(customId);
      expect(screen.queryByRole('listbox')).toBeNull();
    }

    await user.click(screen.getByRole('button', { name: `${name} suggestions` }));
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    const preset = screen.getAllByRole('option').at(optionIndex)!;
    await user.keyboard(arrow);
    expect(input.getAttribute('aria-activedescendant')).toBe(preset.id);
    await user.keyboard('{Enter}');
    const presetId = preset.textContent!;
    expect(input.value).toBe(presetId);
    expect(screen.queryByRole('listbox')).toBeNull();

    await user.clear(input);
    await user.type(input, presetId);
    expect(input.getAttribute('aria-activedescendant')).not.toBeNull();
    await user.keyboard('{Enter}');
    expect(input.value).toBe(presetId);
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it('discards model and key replacements on Back and keeps all six providers available', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API');
    fireEvent.click(screen.getByRole('combobox', { name: 'API service' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['OpenAI', 'Groq', 'Google Gemini', 'Mistral', 'OpenRouter', 'DeepSeek']);
    fireEvent.click(screen.getByRole('option', { name: 'Groq' }));
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'discarded-synthetic-key' } });
    fireEvent.click(screen.getByTestId('settings-back')); await screen.findByTestId('answer-text');
    await openSettings(); tab('Models & API'); expect(screen.getByRole('combobox', { name: 'API service' }).textContent).toBe('OpenAI');
    choose('API service', 'Groq'); expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('');
    expect(driver.saved).toHaveLength(0);
  });
  it('offers Direct across providers and rejects Pro vision/direct while allowing Pro text answering', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API');
    advanced();
    expect(within(screen.getByRole('radiogroup', { name: 'Request pipeline' })).getAllByRole('radio')).toHaveLength(2);
    choose('API service', 'DeepSeek'); fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-key' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Answer model' }), { target: { value: 'deepseek-v4-pro' } });
    fireEvent.blur(screen.getByRole('combobox', { name: 'Answer model' })); choose('Request pipeline', 'Direct screenshot');
    fireEvent.click(screen.getByTestId('settings-save')); expect((await screen.findByRole('alert')).textContent).toContain('text answering only');
    expect(driver.saved).toHaveLength(0);
    choose('Request pipeline', 'Thorough');
    fireEvent.click(screen.getByRole('combobox', { name: 'Screen-reading model' }));
    fireEvent.click(screen.getByRole('button', { name: 'Screen-reading model suggestions' }));
    expect(screen.queryByRole('option', { name: 'deepseek-v4-pro' })).toBeNull();
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(driver.saved[0]?.values.Models?.AnswerModel).toBe('deepseek-v4-pro');
  });
  it('validates Custom instructions and keeps the retained answer through Save/Back', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    choose('Answer mode', 'Custom'); fireEvent.click(screen.getByTestId('settings-save'));
    expect((await screen.findByRole('alert')).textContent).toContain('Enter a custom instruction');
    fireEvent.change(screen.getByRole('textbox', { name: 'Custom instruction' }), { target: { value: 'x'.repeat(2100) } });
    expect(value('Custom instruction')).toHaveLength(2000);
    fireEvent.click(screen.getByTestId('settings-save')); await screen.findByTestId('answer-text');
    expect(driver.saved[0]?.values.CustomInstruction).toHaveLength(2000);
    expect(screen.getByTestId('answer-text').textContent).toBe('Synthetic SC answer');
  });
  it('uses keyboard-accessible in-window listboxes and Escape closes a popup before leaving Settings', async () => {
    fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    const combo = screen.getByRole('combobox', { name: 'Answer mode' });
    fireEvent.keyDown(combo, { key: 'ArrowDown' }); expect(combo.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(combo, { key: 'ArrowDown' }); fireEvent.keyDown(combo, { key: 'Enter' });
    expect(combo.textContent).toBe('Brief');
    fireEvent.click(combo); fireEvent.keyDown(combo, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull(); expect(screen.getByTestId('settings-back')).toBeTruthy();
    fireEvent.keyDown(combo, { key: 'Escape' }); await screen.findByTestId('answer-text');
  });
  it('shows all six active custom shortcuts in Commands without stale defaults', async () => {
    const shortcuts: AppState['shortcuts'] = {
      capture: { Modifiers: 6, Key: 81 }, visibility: { Modifiers: 1, Key: 87 },
      test: { Modifiers: 4, Key: 116 }, settings: { Modifiers: 2, Key: 82 },
      exit: { Modifiers: 3, Key: 69 }, input: { Modifiers: 0, Key: 90 }
    };
    fixture({ shortcuts }); render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Commands');
    const rows = within(screen.getByRole('list', { name: 'Global shortcuts' })).getAllByRole('listitem');
    expect(rows.map(row => `${row.querySelector('.key-caps')!.textContent} — ${row.querySelector('.command-action')!.textContent!.toLowerCase()}`)).toEqual([
      'Ctrl+Shift+Q — capture and answer', 'Alt+W — show or hide panel',
      'Shift+F5 — capture test', 'Ctrl+R — open settings',
      'Ctrl+Alt+E — exit app', 'Z — type a question'
    ]);
    const help = screen.getByText(/Recording\/stream exclusion is best effort/).closest('.commands-text')!.textContent!;
    for (const shortcut of ['Ctrl+Alt+Space', 'Ctrl+/', 'Ctrl+Alt+T', 'Ctrl+I', 'Ctrl+Backspace']) {
      expect(help).not.toContain(shortcut);
    }
  });
  it('shows all Linux actions and notices in Keyboard shortcuts', async () => {
    fixture({ platform: 'linux' }); render(<App />); await screen.findByTestId('answer-text');
    await openSettings();
    disclose('Keyboard shortcuts');

    const help = screen.getByText(/--action=capture/).textContent!;
    const actions = [...help.matchAll(/^--action=([\w-]+) /gm)].map(match => match[1]).sort();
    expect(actions).toEqual(['capture', 'exit', 'input', 'input-with-screenshot', 'settings', 'test', 'visibility']);
    expect(help).toMatch(/--action=input — Open or focus Question\./);
    expect(help).toMatch(/--action=input-with-screenshot — Open Question, or send .* with a screenshot if the question field has focus\./);
    expect(help).toContain('Enter sends text only.');
    expect(help).toContain('Reopen SC to restore a hidden window.');
    expect(help).toContain('SC windows can appear in recordings.');
    expect(screen.queryByText(/Change them in Answer & shortcuts/)).toBeNull();
  });
  it('copies each Linux command from Settings with keyboard focus and feedback', async () => {
    const driver = fixture({ platform: 'linux' }); render(<App />); await screen.findByTestId('answer-text');
    await openSettings();
    choose('Answer mode', 'Brief');
    tab('Commands');
    const user = userEvent.setup();
    const actions = ['capture', 'input', 'input-with-screenshot', 'settings', 'visibility', 'test', 'exit'];
    const commandPage = screen.getByRole('tabpanel');
    commandPage.focus();
    driver.api.command.mockClear().mockResolvedValue('copied');
    expect(screen.getByText(/executable command for a Hyprland binding/)).toBeTruthy();
    expect(screen.getByText(/SC windows can appear in recordings/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open capture test' })).toBeTruthy();
    for (const action of actions) {
      expect(screen.getByText(`/opt/SC/io.github.ziyadin23.sc --action=${action}`)).toBeTruthy();
      const button = screen.getByRole('button', { name: `Copy command for ${action}` });
      await user.tab();
      expect(document.activeElement).toBe(button);
      await user.keyboard('{Enter}');
      expect((await screen.findByText('Command copied.')).closest('[role="status"]')).toBeTruthy();
      expect(document.activeElement).toBe(button);
      expect(screen.getByText('Unsaved changes')).toBeTruthy();
    }
    expect(driver.api.command.mock.calls).toEqual(actions.map(action => [{ type: 'copyLinuxCommand', action }]));
    driver.api.command.mockRejectedValueOnce(new Error('synthetic clipboard failure'));
    await user.keyboard(' ');
    expect((await screen.findByText('Could not copy. Try again.')).closest('[role="status"]')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Copy command for exit' }));
    await user.keyboard(' ');
    await screen.findByText('Command copied.');
    tab('Answer & shortcuts'); tab('Commands');
    expect(screen.queryByText('Could not copy. Try again.')).toBeNull();
    expect(screen.getByText('Unsaved changes')).toBeTruthy();
  });
  it('shows how to assign all seven Plasma actions and keeps the commands available for keyboard copy', async () => {
    const driver = fixture({ platform: 'linux', linuxDesktop: 'plasma' });
    render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    disclose('Keyboard shortcuts');
    expect(screen.getByText(/System Settings → Keyboard → Shortcuts/).textContent).toContain('Add New → Application');
    expect(screen.queryByRole('textbox', { name: 'Capture and answer shortcut' })).toBeNull();
    tab('Commands');
    expect(screen.getByText(/System Settings → Keyboard → Shortcuts/)).toBeTruthy();
    expect(screen.queryByText(/Hyprland/)).toBeNull();
    const actions = ['Capture and answer', 'Open Question', 'Question with screenshot', 'Open Settings', 'Show or hide SC', 'Capture test', 'Exit SC'];
    for (const action of actions) {
      expect(screen.getByRole('button', { name: `Copy command for ${action}` })).toBeTruthy();
    }
    const user = userEvent.setup();
    screen.getByRole('tabpanel').focus();
    for (const action of actions.slice(0, 3)) {
      await user.tab();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: `Copy command for ${action}` }));
    }
    driver.api.command.mockResolvedValue('copied');
    await user.keyboard('{Enter}');
    expect(driver.api.command).toHaveBeenLastCalledWith({ type: 'copyLinuxCommand', action: 'input-with-screenshot' });
    expect(await screen.findByText('Command copied.')).toBeTruthy();
  });
  it('lets Plasma save app preferences when legacy shortcut values conflict', async () => {
    const original = fixture().getState().shortcuts;
    const driver = fixture({ platform: 'linux', linuxDesktop: 'plasma',
      shortcuts: { ...original, capture: original.exit } });
    render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    choose('Answer mode', 'Brief');
    fireEvent.click(screen.getByTestId('settings-save'));
    await screen.findByTestId('answer-text');
    expect(driver.saved).toHaveLength(1);
  });
  it('uses the browser clipboard in the Linux preview and reports a denied write', async () => {
    userEvent.setup();
    const { api } = previewBridge('settings', 'linux');
    const command = { type: 'copyLinuxCommand', action: 'capture' } as const;
    await expect(api.command(command)).resolves.toBe('copied');
    await expect(navigator.clipboard.readText()).resolves.toBe('/opt/SC/io.github.ziyadin23.sc --action=capture');
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    try { await expect(api.command(command)).rejects.toMatchObject({ name: 'NotAllowedError' }); }
    finally { write.mockRestore(); }
  });
  it('records six shortcuts, rejects duplicates and F12, notifies native host and restores defaults', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    disclose('Keyboard shortcuts');
    const capture = screen.getByRole('textbox', { name: 'Capture and answer shortcut' });
    const session = driver.getState().settingsSession;
    fireEvent.focus(capture); expect(driver.api.command).toHaveBeenCalledWith({ type: 'recordShortcut', recording: true, session, focusRevision: driver.getState().settingsFocusRevision });
    fireEvent.keyDown(capture, { key: 'F12', code: 'F12', keyCode: 123 }); expect((capture as HTMLInputElement).value).toContain('F12 is reserved');
    fireEvent.keyDown(capture, { key: 'Enter', code: 'Enter', keyCode: 13, ctrlKey: true }); expect((capture as HTMLInputElement).value).toContain('different shortcut');
    fireEvent.keyDown(capture, { key: 'k', code: 'KeyK', keyCode: 75, ctrlKey: true, shiftKey: true });
    expect((capture as HTMLInputElement).value).toBe('Ctrl+Shift+K');
    expect(driver.api.command).toHaveBeenCalledWith({ type: 'recordShortcut', recording: false, session, focusRevision: driver.getState().settingsFocusRevision });
    const visibility = screen.getByRole('textbox', { name: 'Show or hide panel shortcut' }); fireEvent.focus(visibility);
    await act(async () => driver.emit({ visible: false }));
    expect((visibility as HTMLInputElement).value).toBe('Ctrl+/');
    await act(async () => driver.emit({ visible: true }));
    disclose('Keyboard shortcuts'); fireEvent.click(screen.getByRole('button', { name: 'Restore shortcuts' })); expect((capture as HTMLInputElement).value).toBe('Ctrl+Alt+Space');
    tab('Commands'); expect(screen.getByText(/Recording\/stream exclusion is best effort/)).toBeTruthy();
  });
  it('lets Tab and Shift+Tab leave shortcut fields without recording them', async () => {
    const driver = fixture(); const user = userEvent.setup(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    const capture = screen.getByRole<HTMLInputElement>('textbox', { name: 'Capture and answer shortcut' });
    const visibility = screen.getByRole<HTMLInputElement>('textbox', { name: 'Show or hide panel shortcut' });
    const before = capture.value;
    await user.click(capture); expect(capture.value).toBe('Listening… press a key');
    await user.tab();
    expect(document.activeElement).toBe(visibility);
    expect(capture.value).toBe(before);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(capture);
    expect(visibility.value).not.toBe('Tab');
    expect(driver.api.command.mock.calls.filter(([command]) => command.type === 'settingsDraftChanged')).toEqual([]);
  });
  it('records modifier-only shortcuts on release and stops recording on native window blur', async () => {
    const driver = fixture(); render(<App />); await screen.findByTestId('answer-text'); await openSettings();
    disclose('Keyboard shortcuts');
    const field = screen.getByRole('textbox', { name: 'Capture and answer shortcut' }); fireEvent.focus(field);
    fireEvent.keyDown(field, { key: 'Shift', code: 'ShiftRight', keyCode: 16, shiftKey: true });
    expect((field as HTMLInputElement).value).toContain('Listening');
    fireEvent.keyUp(field, { key: 'Shift', code: 'ShiftRight', keyCode: 16 }); expect((field as HTMLInputElement).value).toBe('Right Shift');
    fireEvent.click(field); fireEvent.blur(window);
    expect(driver.api.command).toHaveBeenLastCalledWith({ type: 'recordShortcut', recording: false, session: driver.getState().settingsSession, focusRevision: driver.getState().settingsFocusRevision });
  });
  it('keeps failed Save drafts editable and shows a bounded error without IPC exception details', async () => {
    const driver = fixture(); driver.api.saveSettings.mockRejectedValueOnce(new Error('private raw storage error'));
    render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API');
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-replacement' } });
    fireEvent.click(screen.getByTestId('settings-save')); expect((await screen.findByRole('alert')).textContent).toContain('Settings were not saved');
    expect(document.body.textContent).not.toContain('private raw storage error');
    expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('synthetic-replacement');
    expect(screen.getByTestId('settings-back').matches(':disabled, [aria-disabled="true"]')).toBe(false);
  });
  it('shows the safe Save failure returned by main and keeps the draft editable', async () => {
    const driver = fixture();
    driver.api.saveSettings.mockResolvedValueOnce({ error: 'Windows could not register a shortcut; it may be reserved or already in use.' });
    render(<App />); await screen.findByTestId('answer-text'); await openSettings(); tab('Models & API');
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-replacement' } });
    fireEvent.click(screen.getByTestId('settings-save'));
    expect((await screen.findByRole('alert')).textContent).toContain('Windows could not register a shortcut; it may be reserved or already in use.');
    expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('synthetic-replacement');
  });
  it('keeps the draft editable and explains how to retry an overlapping save', async () => {
    const driver = fixture();
    driver.api.saveSettings.mockResolvedValueOnce('busy');
    render(<App />);
    await screen.findByTestId('answer-text');
    await openSettings();
    tab('Models & API');
    fireEvent.change(screen.getByTestId('service-key'), { target: { value: 'synthetic-replacement' } });
    fireEvent.click(screen.getByTestId('settings-save'));

    expect((await screen.findByRole('alert')).textContent).toContain('Wait a moment, then try Save again');
    expect((screen.getByTestId('service-key') as HTMLInputElement).value).toBe('synthetic-replacement');
    expect(driver.getState().settingsDirty).toBe(true);
    expect(screen.getByTestId('settings-save').matches(':disabled, [aria-disabled="true"]')).toBe(false);
    expect(driver.saved).toHaveLength(0);
  });
  it('shows shortcut recovery while keeping the active Settings draft and retained answer', async () => {
    const driver = fixture();
    render(<App />);
    await screen.findByTestId('answer-text');
    await openSettings();
    choose('Answer mode', 'Brief');

    await act(async () => driver.emit({ shortcutRecovery: {
      message: 'Settings were not saved. Restart SC to restore the saved shortcuts.',
      code: 'SHORTCUTS-RESTOREFAILED', reportId: 'synthetic', logSaved: false, hint: ''
    } }));
    expect((await screen.findByRole('alert')).textContent).toContain('Restart SC');
    expect(screen.getByRole('combobox', { name: 'Answer mode' }).textContent).toBe('Brief');
    expect(driver.getState().settingsDirty).toBe(true);

    fireEvent.click(screen.getByTestId('settings-back'));
    expect((await screen.findByTestId('answer-text')).textContent).toContain('Synthetic SC answer');
    expect(screen.getByRole('alert').textContent).toContain('Restart SC');
  });
});
