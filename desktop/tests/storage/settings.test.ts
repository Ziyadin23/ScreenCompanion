import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { DEFAULT_APPEARANCE, LEGACY_APPEARANCE, defaultSettings } from '../../src/contracts/defaults';
import { createLinuxCryptor, createSettingsStore, selectLinuxPasswordStore, SettingsError, validateSettings } from '../../src/storage';
import { MAX_MODEL_PIPELINES } from '../../src/contracts/model-pipelines';
vi.mock('node:fs/promises', { spy: true });

// Synthetic encryption verifies the storage contract on every OS; it makes no DPAPI claim.
const syntheticKey = Buffer.alloc(32, 0x43);
function encryption() {
  const plaintexts: Buffer[] = [];
  const cipherInputs: Buffer[] = [];
  return {
    plaintexts, cipherInputs,
    protectData: vi.fn((input: Buffer) => {
      plaintexts.push(input);
      const nonce = randomBytes(12), cipher = createCipheriv('aes-256-gcm', syntheticKey, nonce);
      return Buffer.concat([nonce, cipher.update(input), cipher.final(), cipher.getAuthTag()]);
    }),
    unprotectData: vi.fn((input: Buffer) => {
      cipherInputs.push(input);
      const cipher = createDecipheriv('aes-256-gcm', syntheticKey, input.subarray(0, 12));
      cipher.setAuthTag(input.subarray(-16));
      const value = Buffer.concat([cipher.update(input.subarray(12, -16)), cipher.final()]);
      plaintexts.push(value); return value;
    })
  };
}
let root: string;
beforeEach(async () => { root = await fs.mkdtemp(join(tmpdir(), 'sc-storage-synthetic-')); });
afterEach(async () => { vi.restoreAllMocks(); await fs.rm(root, { force: true, recursive: true }); });
const current = () => join(root, 'SC', 'sc.user.key');
const legacy = () => join(root, 'ScreenCompanion', 'screencompanion.user.key');
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(yes => { resolve = yes; });
  return { promise, resolve };
}
async function rawVault(path: string, value: unknown, crypt = encryption()) {
  await fs.mkdir(join(path, '..'), { recursive: true });
  const plain = Buffer.from(JSON.stringify(value));
  const cipher = crypt.protectData(plain);
  const bytes = Buffer.concat([Buffer.from('SSK3'), cipher]);
  try { await fs.writeFile(path, bytes); } finally { plain.fill(0); cipher.fill(0); }
  return bytes;
}

describe('SSK3 settings', () => {
  it('returns null for a new profile without asking native encryption to load', async () => {
    const crypt = encryption(); expect(await createSettingsStore(crypt, root).load()).toBeNull();
    expect(crypt.unprotectData).not.toHaveBeenCalled();
  });
  it('roundtrips PascalCase provider keys, settings, all six shortcuts and enum strings', async () => {
    const crypt = encryption(), store = createSettingsStore(crypt, root);
    const data = defaultSettings('synthetic-api-key');
    data.ProviderKeys.DeepSeek = 'synthetic-deepseek-key'; data.CustomInstruction = 'synthetic instruction';
    data.Models = { Provider: 'DeepSeek', AnswerModel: 'deepseek-v4-pro', VisionModel: 'deepseek-flash', Thinking: 'High', AnswerTokenLimit: 16000 };
    data.PipelineMode = 'Thorough'; data.ResponseMode = 'Explain steps';
    await store.save(data);
    const file = await fs.readFile(current());
    expect(file.subarray(0, 4).toString()).toBe('SSK3'); expect(file.includes(Buffer.from(data.ApiKey))).toBe(false);
    expect(file.includes(Buffer.from(data.CustomInstruction))).toBe(false);
    expect(await store.load()).toEqual(data);
    expect(crypt.plaintexts.every(b => b.every(v => v === 0))).toBe(true);
    expect(crypt.cipherInputs.every(b => b.every(v => v === 0))).toBe(true);
    expect(await fs.readdir(join(root, 'SC'))).toEqual(['sc.user.key']);
  });
  it('loads older C# fields with current defaults and normalizes appearance without rewriting bytes', async () => {
    const crypt = encryption();
    const data = { ApiKey: 'synthetic', ResponseMode: 'Default', CustomInstruction: '', Capture: { Modifiers: 3, Key: 32 }, Visibility: { Modifiers: 2, Key: 191 }, Test: { Modifiers: 3, Key: 84 }, Appearance: { TextOpacityPercent: 0, TextSizePoints: 100, BackgroundColor: 'bad', TransparencyPercent: -5 } };
    const original = await rawVault(current(), data, crypt);
    const loaded = await createSettingsStore(crypt, root).load();
    expect(loaded?.InputShortcut).toEqual(defaultSettings('').InputShortcut);
    expect(loaded?.Models).toBeNull(); expect(loaded?.PipelineMode).toBeNull();
    expect(loaded?.ProviderKeys.DeepSeek).toBe('');
    expect(loaded?.Appearance).toEqual({ ...LEGACY_APPEARANCE, TransparencyPercent: 0, TextOpacityPercent: 15, TextSizePoints: 28 });
    expect(await fs.readFile(current())).toEqual(original);
  });
  it('accepts historical numeric enum representations and writes canonical enum names', async () => {
    const crypt = encryption(); const data = { ...defaultSettings('synthetic'), Models: { Provider: 5, AnswerModel: 'deepseek-flash', VisionModel: 'deepseek-flash', Thinking: 2 }, PipelineMode: 2 };
    await rawVault(current(), data, crypt);
    const loaded = (await createSettingsStore(crypt, root).load())!;
    expect(loaded.Models?.Provider).toBe('DeepSeek'); expect(loaded.Models?.Thinking).toBe('High'); expect(loaded.PipelineMode).toBe('Direct');
    await createSettingsStore(crypt, root).save(loaded);
    const plain = crypt.unprotectData((await fs.readFile(current())).subarray(4));
    try { expect(JSON.parse(plain.toString()).Models.Provider).toBe('DeepSeek'); } finally { plain.fill(0); }
  });
  it.each([undefined, null, {}, { TextSizePoints: 18, BackgroundColor: '#123456' }])('preserves historical missing appearance fields and vault bytes: %j', async Appearance => {
    const crypt = encryption();
    const data = { ...defaultSettings('synthetic-existing-key'), Appearance };
    const original = await rawVault(current(), data, crypt);
    const loaded = await createSettingsStore(crypt, root).load();
    expect(loaded?.Appearance).toEqual({ ...LEGACY_APPEARANCE, ...(Appearance ?? {}) });
    expect(await fs.readFile(current())).toEqual(original);
  });
  it('uses the new appearance only for fresh settings and preserves complete saved choices', async () => {
    expect(defaultSettings('').Appearance).toEqual({ TransparencyPercent: 10, TextOpacityPercent: 100, TextSizePoints: 11,
      BackgroundColor: '#1C1D20', TextColor: '#F2F3F5', AccentColor: '#385785' });
    const crypt = encryption();
    const Appearance = { ...LEGACY_APPEARANCE, TransparencyPercent: 67, TextSizePoints: 19 };
    const original = await rawVault(current(), { ...defaultSettings('synthetic-existing-key'), Appearance }, crypt);
    expect((await createSettingsStore(crypt, root).load())?.Appearance).toEqual(Appearance);
    expect(await fs.readFile(current())).toEqual(original);
    expect(DEFAULT_APPEARANCE).not.toEqual(LEGACY_APPEARANCE);
  });
  it.each([Buffer.from('SSK1synthetic-password'), Buffer.from('SSK2synthetic-password'), Buffer.from('SSK3foreign-user'), Buffer.from('damaged')])('retains an unreadable vault byte-for-byte', async bytes => {
    await fs.mkdir(join(root, 'SC')); await fs.writeFile(current(), bytes);
    await expect(createSettingsStore(encryption(), root).load()).rejects.toBeInstanceOf(SettingsError);
    expect(await fs.readFile(current())).toEqual(bytes);
  });
  it('rejects oversized vaults before decryption and malformed JSON with content-free errors', async () => {
    const crypt = encryption(); await fs.mkdir(join(root, 'SC')); const oversized = Buffer.alloc(1024 * 1024 + 1, 7);
    await fs.writeFile(current(), oversized);
    await expect(createSettingsStore(crypt, root).load()).rejects.toBeInstanceOf(SettingsError);
    expect(crypt.unprotectData).not.toHaveBeenCalled(); expect(await fs.stat(current())).toHaveProperty('size', oversized.length);
    const plain = Buffer.from('{synthetic-secret'); const encrypted = crypt.protectData(plain); plain.fill(0);
    await fs.writeFile(current(), Buffer.concat([Buffer.from('SSK3'), encrypted])); encrypted.fill(0);
    await expect(createSettingsStore(crypt, root).load()).rejects.not.toThrow('synthetic-secret');
  });
  it('keeps the existing vault when encryption fails and wipes transient plaintext', async () => {
    const crypt = encryption(), store = createSettingsStore(crypt, root); await store.save(defaultSettings('first-synthetic'));
    const original = await fs.readFile(current()); let transient: Buffer | undefined;
    crypt.protectData.mockImplementationOnce(input => { transient = input; throw new Error('synthetic-secret'); });
    await expect(store.save(defaultSettings('second-synthetic'))).rejects.not.toThrow('synthetic-secret');
    expect(await fs.readFile(current())).toEqual(original); expect(transient?.every(v => v === 0)).toBe(true);
  });
  it('preserves the current vault and removes the temporary file if atomic publication fails', async () => {
    const crypt = encryption(), store = createSettingsStore(crypt, root);
    await store.save(defaultSettings('first-synthetic'));
    const original = await fs.readFile(current());
    vi.spyOn(fs, 'rename').mockRejectedValueOnce(Object.assign(new Error('synthetic failure'), { code: 'EACCES' }));
    await expect(store.save(defaultSettings('second-synthetic'))).rejects.toBeInstanceOf(SettingsError);
    expect(await fs.readFile(current())).toEqual(original);
    expect(await fs.readdir(join(root, 'SC'))).toEqual(['sc.user.key']);
    expect(crypt.plaintexts.every(value => value.every(byte => byte === 0))).toBe(true);
  });
  it.each([
    { ApiKey: '' }, { ApiKey: 'bad\nkey' }, { CustomInstruction: 'x'.repeat(2001) },
    { Capture: { Modifiers: 2, Key: 123 } }, { Capture: { Modifiers: 2, Key: 13 } },
    { Appearance: { ...defaultSettings('').Appearance, TextOpacityPercent: 14 } },
    { ProviderKeys: { ...defaultSettings('').ProviderKeys, DeepSeek: 'bad\rkey' } },
    { PipelineMode: 'Balanced' }, { Models: { Provider: 'OpenAI', AnswerModel: 'https://bad', VisionModel: 'ok', Thinking: 'None', AnswerTokenLimit: null } }
  ])('rejects invalid saves before encryption', async patch => {
    const crypt = encryption(), data = { ...defaultSettings('synthetic'), ...patch } as Parameters<typeof validateSettings>[0];
    expect(() => validateSettings(data)).toThrow(); await expect(createSettingsStore(crypt, root).save(data)).rejects.toThrow();
    expect(crypt.protectData).not.toHaveBeenCalled();
  });
  it.each(['Balanced', 'balanced', 1])('migrates legacy mode %j without changing encrypted bytes', async PipelineMode => {
    const crypt = encryption();
    const bytes = await rawVault(current(), { ...defaultSettings('synthetic'), PipelineMode }, crypt);
    const loaded = await createSettingsStore(crypt, root).load();
    expect(loaded?.PipelineMode).toBe('Thorough'); expect(loaded?.ModelPipelines).toEqual([]);
    expect(await fs.readFile(current())).toEqual(bytes);
  });
  it('persists independent model preferences across a new store instance', async () => {
    const crypt = encryption(), data = defaultSettings('synthetic');
    data.PipelineMode = 'Direct';
    data.ModelPipelines = [{ Provider: 'OpenAI', AnswerModel: 'shared-model', PipelineMode: 'Direct' },
      { Provider: 'Gemini', AnswerModel: 'shared-model', PipelineMode: 'Thorough' },
      { Provider: 'OpenAI', AnswerModel: 'another-model', PipelineMode: 'Thorough' }];
    await createSettingsStore(crypt, root).save(data);
    const bytes = await fs.readFile(current());
    expect(await createSettingsStore(crypt, root).load()).toEqual(data);
    expect(await fs.readFile(current())).toEqual(bytes);
  });
  it.each([
    null, {}, [{ Provider: 'other', AnswerModel: 'model', PipelineMode: 'Thorough' }],
    [{ Provider: 'OpenAI', AnswerModel: 'https://private.example', PipelineMode: 'Direct' }],
    [{ Provider: 'OpenAI', AnswerModel: 'model', PipelineMode: 'Balanced' }],
    Array.from({ length: 2 }, () => ({ Provider: 'OpenAI', AnswerModel: 'same-model', PipelineMode: 'Direct' })),
    Array.from({ length: MAX_MODEL_PIPELINES + 1 }, (_, i) => ({ Provider: 'OpenAI', AnswerModel: 'model-' + i, PipelineMode: 'Direct' }))
  ])('preserves malformed model-preference vaults and rejects saves before encryption: %j', async ModelPipelines => {
    const crypt = encryption(), data = { ...defaultSettings('synthetic'), ModelPipelines };
    const bytes = await rawVault(current(), data, crypt);
    crypt.protectData.mockClear();
    await expect(createSettingsStore(crypt, root).load()).rejects.toBeInstanceOf(SettingsError);
    expect(await fs.readFile(current())).toEqual(bytes);
    await expect(createSettingsStore(crypt, root).save(data as ReturnType<typeof defaultSettings>)).rejects.toBeInstanceOf(SettingsError);
    expect(crypt.protectData).not.toHaveBeenCalled();
  });
});

describe('copy-only migration and panel size', () => {
  it('keeps Windows shortcut restrictions out of Linux settings saves', async () => {
    const data = defaultSettings('synthetic-secret');
    data.Capture = data.Test = { Key: 123, Modifiers: 0 };
    const store = createSettingsStore(encryption(), root, { platform: 'linux' });
    await expect(store.save(data)).resolves.toBeUndefined();
    expect((await store.load())?.Capture).toEqual(data.Capture);
    expect(() => validateSettings(data, 'windows')).toThrow('valid, different shortcut');
    data.Capture = { Key: 0, Modifiers: 0 };
    await expect(store.save(data)).rejects.toThrow('Stored shortcut fields are invalid');
  });
  it.skipIf(process.platform !== 'linux')('rejects an invalid or unreadable legacy path before selecting a different vault', async () => {
    const path = join(root, 'SC', 'sc.linux.key');
    const wallet = join(root, 'SC', 'sc.linux.kwallet6.key');
    const crypt = encryption();
    const configured = await rawVault(wallet, defaultSettings('synthetic-kwallet'), crypt);
    await fs.symlink(join(root, 'missing'), path);
    expect(() => selectLinuxPasswordStore(root, true)).toThrow(SettingsError);
    await expect(createSettingsStore(crypt, root, { platform: 'linux' }).load()).rejects.toBeInstanceOf(SettingsError);
    expect(await fs.readFile(wallet)).toEqual(configured);
    await fs.rm(path);
    const saved = await rawVault(path, defaultSettings('synthetic-libsecret'), crypt);
    expect(selectLinuxPasswordStore(root, true)).toBe('gnome-libsecret');
    vi.mocked(fs.open).mockRejectedValueOnce(Object.assign(new Error('Permission denied'), { code: 'EACCES' }));
    await expect(createSettingsStore(crypt, root, { platform: 'linux' }).load()).rejects.toBeInstanceOf(SettingsError);
    expect(await fs.readFile(path)).toEqual(saved);
  });
  it('rejects weak fallback ciphertext even when Electron reports a secure backend', async () => {
    const encrypted = Buffer.from('v10weak');
    const decryptString = vi.fn(() => 'weak');
    const crypt = createLinuxCryptor({ isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'kwallet6',
      encryptString: () => encrypted, decryptString }, 'kwallet6');
    expect(() => crypt.protectData(Buffer.from('synthetic-secret'))).toThrow('keyring encryption failed');
    expect(encrypted).toEqual(Buffer.alloc(encrypted.length));
    expect(() => crypt.unprotectData(Buffer.from('v10weak'))).toThrow('require keyring encryption');
    expect(decryptString).not.toHaveBeenCalled();
  });
  it.each(['basic_text', 'unknown', ''])('does not write settings with the %s Linux storage backend', async backend => {
    const crypt = createLinuxCryptor({ isEncryptionAvailable: () => true, getSelectedStorageBackend: () => backend,
      encryptString: () => Buffer.from('weak'), decryptString: () => 'weak' });
    const store = createSettingsStore(crypt, root, { platform: 'linux' });
    await expect(store.save(defaultSettings('synthetic-secret'))).rejects.toThrow('keyring');
    await expect(fs.access(join(root, 'SC', 'sc.linux.key'))).rejects.toMatchObject({ code: 'ENOENT' });
  });
  it('does not write Linux settings when the secure keyring is unavailable', async () => {
    const crypt = createLinuxCryptor({ isEncryptionAvailable: () => false, getSelectedStorageBackend: () => 'gnome_libsecret',
      encryptString: () => Buffer.from('weak'), decryptString: () => 'weak' });
    await expect(createSettingsStore(crypt, root, { platform: 'linux' }).save(defaultSettings('synthetic-secret'))).rejects.toThrow('keyring');
    await expect(fs.access(join(root, 'SC', 'sc.linux.key'))).rejects.toMatchObject({ code: 'ENOENT' });
  });
  it('keeps Linux settings separate from Windows vaults and never migrates them', async () => {
    const crypt = encryption();
    const original = await rawVault(legacy(), defaultSettings('windows-synthetic'), crypt);
    const store = createSettingsStore(crypt, root, { platform: 'linux' });
    expect(await store.load()).toBeNull();
    await store.save(defaultSettings('linux-synthetic'));
    expect((await store.load())?.ApiKey).toBe('linux-synthetic');
    expect(await fs.readFile(legacy())).toEqual(original);
    expect(await fs.readFile(join(root, 'SC', 'sc.linux.key'))).not.toContain('linux-synthetic');
    await expect(fs.access(current())).rejects.toMatchObject({ code: 'ENOENT' });
  });
  it('atomically copies the legacy encrypted vault and retains original bytes', async () => {
    const crypt = encryption(); const original = await rawVault(legacy(), defaultSettings('legacy-synthetic'), crypt);
    expect((await createSettingsStore(crypt, root).load())?.ApiKey).toBe('legacy-synthetic');
    expect(await fs.readFile(current())).toEqual(original); expect(await fs.readFile(legacy())).toEqual(original);
    expect(await fs.readdir(join(root, 'SC'))).toEqual(['sc.user.key']);
  });
  it('gives an existing current vault priority over the legacy copy', async () => {
    const crypt = encryption(); const old = await rawVault(legacy(), defaultSettings('legacy-synthetic'), crypt);
    const newer = await rawVault(current(), defaultSettings('current-synthetic'), crypt);
    expect((await createSettingsStore(crypt, root).load())?.ApiKey).toBe('current-synthetic');
    expect(await fs.readFile(current())).toEqual(newer); expect(await fs.readFile(legacy())).toEqual(old);
  });
  it('gives a vault created while migration is copying priority', async () => {
    const crypt = encryption(); await rawVault(legacy(), defaultSettings('legacy-synthetic'), crypt);
    const winner = await rawVault(join(root, 'winner'), defaultSettings('racing-current-synthetic'), crypt);
    const { copyFile } = await vi.importActual<typeof fs>('node:fs/promises');
    vi.spyOn(fs, 'copyFile').mockImplementationOnce(async (source, target, flags) => {
      await copyFile(source, target, flags); await fs.writeFile(current(), winner, { flag: 'wx' });
    });
    expect((await createSettingsStore(crypt, root).load())?.ApiKey).toBe('racing-current-synthetic');
    expect(await fs.readFile(current())).toEqual(winner); expect(await fs.readdir(join(root, 'SC'))).toEqual(['sc.user.key']);
  });
  it('detects password vaults without reading or changing them', async () => {
    const original = Buffer.from('SSK2synthetic-only'); await fs.mkdir(join(root, 'ScreenCompanion'));
    await fs.writeFile(join(root, 'ScreenCompanion', 'screencompanion.key'), original);
    const store = createSettingsStore(encryption(), root);
    expect(await store.legacyPasswordVaultExists()).toBe(true); expect(await store.load()).toBeNull();
    expect(await fs.readFile(join(root, 'ScreenCompanion', 'screencompanion.key'))).toEqual(original);
    await fs.rm(join(root, 'ScreenCompanion'), { recursive: true });
    await fs.writeFile(join(root, 'screencompanion.key'), original); expect(await store.legacyPasswordVaultExists(root)).toBe(true);
  });
  it('uses legacy panel dimensions until a current size has been saved', async () => {
    await fs.mkdir(join(root, 'ScreenCompanion')); await fs.writeFile(join(root, 'ScreenCompanion', 'window-size.json'), '{"Width":640,"Height":480}');
    const store = createSettingsStore(encryption(), root);
    expect(await store.loadWindowSize()).toEqual({ Width: 640, Height: 480 });
    expect(await store.saveWindowSize({ Width: 800, Height: 600 })).toBe(true);
    expect(await store.loadWindowSize()).toEqual({ Width: 800, Height: 600 });
    expect(await fs.readFile(join(root, 'ScreenCompanion', 'window-size.json'), 'utf8')).toBe('{"Width":640,"Height":480}');
  });
  it('persists the last requested panel size when an earlier publication is delayed and snapshots queued dimensions', async () => {
    const store = createSettingsStore(encryption(), root);
    const { rename } = await vi.importActual<typeof fs>('node:fs/promises');
    const entered = deferred(), release = deferred();
    vi.spyOn(fs, 'rename').mockImplementationOnce(async (source, target) => {
      entered.resolve(); await release.promise; await rename(source, target);
    });
    const writes = vi.spyOn(fs, 'mkdir');
    const first = store.saveWindowSize({ Width: 800, Height: 600 });
    await entered.promise;
    const requested = { Width: 900, Height: 700 };
    const last = store.saveWindowSize(requested);
    requested.Width = 1200; requested.Height = 800;
    try {
      // Let an unordered later write finish first; a FIFO queue keeps it pending.
      if (writes.mock.calls.length > 1) await last;
    } finally { release.resolve(); }
    expect(await Promise.all([first, last])).toEqual([true, true]);
    expect(await store.loadWindowSize()).toEqual({ Width: 900, Height: 700 });
    expect(await fs.readdir(join(root, 'SC'))).toEqual(['window-size.json']);
  });
  it('continues saving queued panel sizes after an atomic publication fails', async () => {
    const store = createSettingsStore(encryption(), root);
    const entered = deferred(), release = deferred();
    vi.spyOn(fs, 'rename').mockImplementationOnce(async () => {
      entered.resolve(); await release.promise;
      throw Object.assign(new Error('synthetic publication failure'), { code: 'EACCES' });
    });
    const first = store.saveWindowSize({ Width: 800, Height: 600 });
    await entered.promise;
    const next = store.saveWindowSize({ Width: 900, Height: 700 });
    release.resolve();
    expect(await Promise.all([first, next])).toEqual([false, true]);
    expect(await store.loadWindowSize()).toEqual({ Width: 900, Height: 700 });
    expect(await fs.readdir(join(root, 'SC'))).toEqual(['window-size.json']);
  });
  it.each(['{}', '{"Width":0,"Height":100}', '{"Width":1.5,"Height":100}', '{"Width":16385,"Height":100}', 'invalid', ' '.repeat(4097)])('falls back for malformed or unbounded panel sizes', async json => {
    await fs.mkdir(join(root, 'SC')); await fs.writeFile(join(root, 'SC', 'window-size.json'), json);
    const store = createSettingsStore(encryption(), root); expect(await store.loadWindowSize()).toBeNull();
    expect(await store.saveWindowSize({ Width: -1, Height: 100 })).toBe(false);
    expect(await fs.readFile(join(root, 'SC', 'window-size.json'), 'utf8')).toBe(json);
  });
});
