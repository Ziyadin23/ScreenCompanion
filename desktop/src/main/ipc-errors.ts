import type { SettingsSaveResult } from '../contracts';
import { hasUserMessage } from './diagnostics';

export const genericActionError = 'SC could not complete this action. Check the settings and try again.';
export const genericSaveError = 'Settings were not saved. Check your settings and try again.';

export function ipcErrorMessage(error: unknown): string {
  return hasUserMessage(error) ? error.message : genericActionError;
}

/** Return a Settings Save failure as data so the renderer can show the safe message. */
export async function saveSettingsOverIpc(save: () => Promise<SettingsSaveResult>): Promise<SettingsSaveResult> {
  try { return await save(); }
  catch (error) { return { error: hasUserMessage(error) ? error.message : genericSaveError }; }
}
