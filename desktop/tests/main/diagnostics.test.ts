import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDiagnostics } from '../../src/main/diagnostics';
import { commandSchema, settingsDraftSchema } from '../../src/main/validation';
import { defaultSettings } from '../../src/contracts/defaults';
import { ShortcutError } from '../../src/platform/shortcuts';
import { PipelineFailure } from '../../src/pipeline/trace';
import { SettingsError } from '../../src/storage';

describe('diagnostic privacy and renderer boundaries', () => {
  it('does not persist exception messages, arbitrary event fields or content', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sc-diagnostic-'));
    try {
      const diagnostics = createDiagnostics(directory, 'test');
      const failure = diagnostics.failure('Capture', new Error('SECRET_CAPTURE_AND_KEY'));
      diagnostics.pipeline({ kind: 'pipeline', requestId: 'owned-id', stage: 'SECRET_STAGE', attempt: 1, code: 'SECRET_CODE', detail: 'SECRET_DETAIL', outcome: 'Completed' });
      expect(failure.logSaved).toBe(true); expect(failure.message).not.toContain('SECRET');
      expect(await readFile(join(directory, 'diagnostics.log'), 'utf8')).not.toContain('SECRET');
    } finally { await rm(directory, { recursive: true, force: true }); }
  });
  it('still reports a diagnostic when logging is unavailable', () => {
    expect(createDiagnostics(null, 'test').failure('Startup', new Error('private'))).toMatchObject({ logSaved: false, code: 'STARTUP-UNEXPECTED' });
  });
  it('retains safe actionable pipeline messages and the precise stage', () => {
    const error = new PipelineFailure('owned-request', 'Answer', 1, 'UnsupportedModel', 'The selected text-only model cannot accept task images.');
    expect(createDiagnostics(null, 'test').failure('ApiRequest', error)).toMatchObject({
      message: 'The selected text-only model cannot accept task images.', code: 'ANSWER-UNSUPPORTEDMODEL'
    });
  });
  it('retains actionable settings and shortcut failures with normalized safe codes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sc-diagnostic-'));
    try {
      const diagnostics = createDiagnostics(directory, 'test');
      const settings = new SettingsError('The saved settings are invalid, damaged, or unavailable for this Windows user.');
      expect(diagnostics.failure('Startup', settings)).toMatchObject({ message: settings.message, code: 'STARTUP-SETTINGSINVALID', logSaved: true });
      const shortcut = new ShortcutError('Ctrl+Alt+Space is already used by another application.');
      expect(diagnostics.failure('Shortcuts', shortcut)).toMatchObject({ message: shortcut.message, code: 'SHORTCUTS-UNEXPECTED' });
      diagnostics.pipeline({ kind: 'pipeline', requestId: 'owned-id', stage: 'Answer', attempt: 1, code: 'settings_invalid', detail: 'None', outcome: 'Failed' });
      const entries = (await readFile(join(directory, 'diagnostics.log'), 'utf8')).trim().split('\n').map(line => JSON.parse(line) as { kind: string; code: string });
      expect(entries.find(entry => entry.kind === 'pipeline')?.code).toBe('Unexpected');
    } finally { await rm(directory, { recursive: true, force: true }); }
  });
  it('validates IPC payload sizes and excludes credentials from drafts', () => {
    expect(commandSchema.safeParse({ type: 'submit', question: 'x'.repeat(4001) }).success).toBe(false);
    const { ApiKey: _key, ProviderKeys: _keys, ...values } = defaultSettings('synthetic');
    const draft = { session: 1, values, keyPresence: { OpenAI: true, Groq: false, Gemini: false, Mistral: false, OpenRouter: false, DeepSeek: false }, keyUpdates: {}, pipelineUpdates: [] };
    expect(settingsDraftSchema.safeParse(draft).success).toBe(true);
    expect(settingsDraftSchema.safeParse({ ...draft, keyUpdates: { OpenAI: 'bad\nkey' } }).success).toBe(false);
    const update = { Provider: 'OpenAI', AnswerModel: 'synthetic-model', PipelineMode: 'Thorough' };
    expect(settingsDraftSchema.safeParse({ ...draft, pipelineUpdates: [update] }).success).toBe(true);
    expect(settingsDraftSchema.safeParse({ ...draft, pipelineUpdates: [update, update] }).success).toBe(false);
  });
  it('requires an explicit screenshot choice and bounds measured input geometry', () => {
    for (const includeScreenshot of [true, false]) expect(commandSchema.safeParse({ type: 'submit', question: 'Synthetic task', includeScreenshot }).success).toBe(true);
    for (const includeScreenshot of [undefined, 'yes', 1]) expect(commandSchema.safeParse({ type: 'submit', question: 'Synthetic task', includeScreenshot }).success).toBe(false);
    for (const height of [0, -1, 1.5, 32769, NaN]) expect(commandSchema.safeParse({ type: 'inputHeight', height }).success).toBe(false);
    expect(commandSchema.safeParse({ type: 'inputHeight', height: 76 }).success).toBe(true);
  });
  it.each([
    { type: 'recordShortcut', recording: true, focusRevision: 0 },
    { type: 'settingsDraftChanged', dirty: true }
  ] as const)('requires a Settings session for $type IPC', command => {
    for (const session of [undefined, -1, 1.5, '1', NaN, Infinity]) {
      expect(commandSchema.safeParse({ ...command, session }).success).toBe(false);
    }
    expect(commandSchema.parse({ ...command, session: 1 })).toEqual({ ...command, session: 1 });
  });
  it('requires a focus revision for shortcut recording', () => {
    for (const recording of [true, false]) {
      const command = { type: 'recordShortcut', recording, session: 1 };
      for (const focusRevision of [undefined, -1, 0.5, '1'])
        expect(commandSchema.safeParse({ ...command, focusRevision }).success).toBe(false);
      expect(commandSchema.safeParse({ ...command, focusRevision: 2 }).success).toBe(true);
    }
  });
});
