import { defineConfig } from '@playwright/test';

// scripts/preview-tests.mjs passes the port of the preview that it already serves.
const served = process.env.SC_PREVIEW_PORT;
const port = served ?? '43290';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/preview',
  testMatch: '**/tests/preview/*.spec.ts',
  // tests/preview/playwright.config.ts runs this file with its own font settings.
  testIgnore: '**/setup-font-scaling.spec.ts',
  // Playwright empties this folder at the start, so it must not contain another suite's output.
  outputDir: './test-results/preview-panels',
  workers: 1,
  use: { baseURL, browserName: 'chromium', reducedMotion: 'reduce' },
  webServer: served ? undefined : { command: `npm run preview:astryx -- --port ${port}`, url: baseURL, reuseExistingServer: false },
});
