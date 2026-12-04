import { expect, test } from '@playwright/test';

const preview = '/?update=downloaded';

test('keeps updates unavailable in the default preview and on Linux', async ({ page }) => {
  for (const url of ['/', '/?update=unknown', `${preview}&platform=linux`]) {
    await page.goto(url);
    await page.getByRole('tab', { name: 'Updates' }).click();
    await expect(page.getByText(url.endsWith('linux') ? /Install a newer RPM/ : /Portable and preview builds use manual updates/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Restart and install' })).toHaveCount(0);
  }
});

test('opens the downloaded update directly and simulates restart by keyboard', async ({ page }) => {
  const externalRequests: string[] = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') return route.continue();
    externalRequests.push(url.href);
    return route.abort();
  });
  await page.goto(preview);
  const restart = page.getByRole('button', { name: 'Restart and install' });
  const check = page.getByRole('button', { name: 'Check for updates' });
  await expect(page.getByRole('tab', { name: 'Updates' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText(/preview.*ready to install/i)).toBeVisible();
  await expect(restart).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Updates' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(check).toBeFocused();
  await expect(check).toBeDisabled();
  await page.keyboard.press('Tab');
  await expect(restart).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Simulated restart/i)).toBeVisible();
  await expect(check).toBeDisabled();
  await expect(restart).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp('update=downloaded$'));
  await page.reload();
  await expect(restart).toBeEnabled();
  expect(externalRequests).toEqual([]);
});

test('uses the real unsaved draft notice and clears it on reload', async ({ page }) => {
  await page.goto(preview);
  const updates = page.getByRole('tab', { name: 'Updates' });
  await updates.focus();
  await page.keyboard.press('Home');
  await page.getByRole('combobox', { name: 'Answer mode' }).click();
  await page.getByRole('option', { name: 'Custom' }).click();
  await page.getByRole('textbox', { name: 'Custom instruction' }).fill('Synthetic draft');
  await page.getByRole('tab', { name: 'Answer & shortcuts' }).focus();
  await page.keyboard.press('End');
  await expect(updates).toBeFocused();
  const restart = page.getByRole('button', { name: 'Restart and install' });
  await expect(restart).toBeDisabled();
  await expect(restart).toHaveAccessibleDescription(/Save your Settings changes or use Back/);
  await expect(page.getByRole('note')).toContainText('Reopen Updates afterward');
  await page.reload();
  await expect(restart).toBeEnabled();
  await expect(page.getByRole('note')).toHaveCount(0);
});
