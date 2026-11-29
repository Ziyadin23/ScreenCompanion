import { expect, test } from '@playwright/test';

test('opens the synthetic Answer directly', async ({ page }) => {
  await page.goto('/?surface=answer');
  await expect(page.getByRole('region', { name: 'Answer', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Question' })).toHaveCount(0);
});

test('opens a fresh, focused Question when the preview link is reloaded', async ({ page }) => {
  await page.goto('/?surface=input&platform=linux');
  const question = page.getByRole('textbox', { name: 'Question' });
  await expect(question).toBeFocused();
  await question.fill('Synthetic draft');
  await question.press('Escape');
  await expect(question).toHaveCount(0);
  await page.reload();
  await expect(question).toBeFocused();
  await expect(question).toHaveValue('');
});

test('keeps Plasma command copy reachable by keyboard in compact Settings', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 320, height: 420 });
  await page.goto('/?platform=linux&desktop=plasma');
  await page.getByRole('tab', { name: 'Commands' }).click();
  await expect(page.getByText(/System Settings → Keyboard → Shortcuts/)).toBeVisible();
  await page.getByRole('tabpanel').focus();
  for (const label of ['Capture and answer', 'Open Question', 'Question with screenshot', 'Open Settings', 'Show or hide SC', 'Capture test', 'Exit SC']) {
    await page.keyboard.press('Tab');
    const copy = page.getByRole('button', { name: `Copy command for ${label}`, exact: true });
    await expect(copy).toBeFocused();
    await expect(copy).toBeInViewport();
  }
  await page.keyboard.press('Space');
  await expect(page.getByText('Command copied.')).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('/opt/SC/io.github.ziyadin23.sc --action=exit');
});
