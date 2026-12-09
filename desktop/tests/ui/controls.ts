import type { Page } from '@playwright/test';

/** Astryx sliders are div[role=slider] thumbs; Playwright fill() only works on inputs, so step with the keyboard. */
export async function setSlider(page: Page, name: string, value: number) {
  const thumb = page.getByRole('slider', { name, exact: true });
  const current = Number(await thumb.getAttribute('aria-valuenow'));
  const key = value > current ? 'ArrowRight' : 'ArrowLeft';
  for (let step = 0; step < Math.abs(value - current); step++) await thumb.press(key);
}

/** Selects one option of an Astryx SegmentedControl. */
export async function segment(page: Page, name: string, option: string) {
  await page.getByRole('radiogroup', { name, exact: true }).getByRole('radio', { name: option, exact: true }).click();
}
