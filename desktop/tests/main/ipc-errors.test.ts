import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/main/diagnostics';
import { genericActionError, genericSaveError, ipcErrorMessage, saveSettingsOverIpc } from '../../src/main/ipc-errors';
import { ShortcutError } from '../../src/platform/shortcuts';
import { SettingsError } from '../../src/storage';

describe('IPC error messages', () => {
  it('forwards known application messages to the renderer', () => {
    expect(ipcErrorMessage(new AppError('INVALIDMODEL', 'Choose an image-capable answer model.'))).toBe('Choose an image-capable answer model.');
    expect(ipcErrorMessage(new SettingsError('The saved settings are invalid, damaged, or unavailable for this Windows user.')))
      .toBe('The saved settings are invalid, damaged, or unavailable for this Windows user.');
    expect(ipcErrorMessage(new ShortcutError('Ctrl+Alt+Space is already used by another application.')))
      .toBe('Ctrl+Alt+Space is already used by another application.');
  });
  it('returns a Settings Save failure as safe data with Save-specific fallback wording', async () => {
    const settings = new SettingsError('The saved settings are invalid, damaged, or unavailable for this Windows user.');
    const shortcut = new ShortcutError('Windows could not register a shortcut; it may be reserved or already in use.');
    await expect(saveSettingsOverIpc(async () => { throw settings; })).resolves.toEqual({ error: settings.message });
    await expect(saveSettingsOverIpc(async () => { throw shortcut; })).resolves.toEqual({ error: shortcut.message });
    await expect(saveSettingsOverIpc(async () => { throw new Error('private storage failure'); }))
      .resolves.toEqual({ error: genericSaveError });
    await expect(saveSettingsOverIpc(async () => 'saved')).resolves.toBe('saved');
  });
  it('hides unknown exception messages', () => {
    expect(ipcErrorMessage(new Error('private storage failure'))).toBe(genericActionError);
    expect(ipcErrorMessage('private storage failure')).toBe(genericActionError);
  });
});
