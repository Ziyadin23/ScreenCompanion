import { describe, expect, it } from 'vitest';
import { controllerFixture } from './controller-fixture';

describe('shortcut registration failure message', () => {
  it('gives the likely cause when startup fails and SC closes', async () => {
    const { applyShortcuts, controller } = controllerFixture();
    applyShortcuts.mockRejectedValue(new Error('RegisterHotKey failed'));

    await expect(controller.initialize()).rejects.toMatchObject({
      code: 'SHORTCUTFAILED',
      message: 'SC could not register its keyboard shortcuts. Another app may use the same keys. Close that app, then start SC again.',
    });
  });

  it('adds the panel and tray advice after setup, when SC stays open', async () => {
    const { applyShortcuts, controller } = controllerFixture(null);
    applyShortcuts.mockRejectedValue(new Error('RegisterHotKey failed'));

    await controller.initialize();
    await controller.setup({ apiKey: 'synthetic-key', provider: 'OpenAI' });

    expect(controller.getState().error?.message).toBe(
      'SC could not register its keyboard shortcuts. Another app may use the same keys. Close that app, then restart SC. Until then, use the panel controls or the tray menu.',
    );
  });
});
