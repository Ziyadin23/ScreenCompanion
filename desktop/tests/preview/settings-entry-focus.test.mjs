import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { chromium, expect } from '@playwright/test';

const renderer = fileURLToPath(new URL('../../out/renderer/', import.meta.url));
const origin = 'http://sc.test';
let browser;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

// 420×300, a 32px font and a long recovery message leave about 1px around the focused control.
async function openSettings(t, { reducedMotion = 'no-preference', heldAt = 0 } = {}) {
  const page = await browser.newPage({ viewport: { width: 420, height: 300 }, reducedMotion });
  t.after(() => page.close());
  // Serve only the production renderer from disk. No app, vault or external requests.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (url.origin !== origin || !/^(index\.html|assets\/[\w.-]+)$/.test(path)) return route.abort();
    return route.fulfill({ path: join(renderer, path) });
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
  await page.addInitScript(heldAt => {
    const shortcuts = { capture: { Modifiers: 3, Key: 32 }, test: { Modifiers: 3, Key: 84 },
      exit: { Modifiers: 2, Key: 8 }, visibility: { Modifiers: 2, Key: 191 },
      input: { Modifiers: 2, Key: 13 }, settings: { Modifiers: 2, Key: 73 } };
    const appearance = { TextSizePoints: 11, TransparencyPercent: 10, TextOpacityPercent: 100,
      BackgroundColor: '#1C1D20', TextColor: '#F2F3F5', AccentColor: '#385785' };
    const state = { surface: 'settings', platform: 'windows', visible: true, busy: false, version: 'fixture',
      settingsSession: 1, settingsRevision: 0, settingsFocusRevision: 0, settingsSaving: false, settingsDirty: false,
      shortcutRecovery: { message: `Restart SC to restore the saved shortcuts.${' Additional recovery details.'.repeat(16)}`,
        code: 'SHORTCUTS-RESTOREFAILED', reportId: '000000000001' },
      shortcuts, appearance, answer: 'Retained answer', error: null, updates: { status: 'disabled' } };
    const draft = { session: 1, values: { ResponseMode: 'Brief', CustomInstruction: '', Appearance: appearance,
      Models: { Provider: 'OpenAI', AnswerModel: 'gpt-6-luna', VisionModel: 'gpt-6-luna', Thinking: 'None', AnswerTokenLimit: null },
      ModelPipelines: [], PipelineMode: 'Thorough', CommandsShown: true, Capture: shortcuts.capture, Test: shortcuts.test,
      ExitShortcut: shortcuts.exit, Visibility: shortcuts.visibility, InputShortcut: shortcuts.input, SettingsShortcut: shortcuts.settings },
      keyPresence: { OpenAI: true }, keyUpdates: {}, pipelineUpdates: [] };
    globalThis.sc = { getState: async () => state, subscribe: () => () => {}, getSettingsDraft: async () => structuredClone(draft),
      command: async () => undefined, onScroll: () => () => {}, onInputAction: () => () => {} };
    // Hold the entry animation as soon as the fields mount, before the browser draws a frame.
    const { document } = globalThis;
    new globalThis.MutationObserver((_, observer) => {
      const fields = document.querySelector('.settings-fields');
      if (!fields) return;
      observer.disconnect();
      const [entry] = fields.getAnimations();
      if (!entry) return;
      entry.pause();
      entry.currentTime = heldAt;
      globalThis.entry = entry;
    }).observe(document, { childList: true, subtree: true });
  }, heldAt);
  await page.goto(origin);
  await expect(page.getByRole('heading', { name: 'Answer & shortcuts' })).toBeFocused();
  return page;
}

const entryStyle = page => page.locator('.settings-fields').evaluate(node => {
  const view = node.ownerDocument.defaultView;
  const { opacity, transform } = view.getComputedStyle(node);
  return { opacity: Number(opacity), offset: new view.DOMMatrix(transform).m42 };
});
const settled = { opacity: 1, offset: 0 };

for (const heldAt of [0, 40]) test(`a control focused ${heldAt} ms into the Settings entry animation keeps its whole focus ring`, async t => {
  const page = await openSettings(t, { heldAt });
  const moving = await entryStyle(page);
  assert.ok(moving.offset > 1 && moving.opacity < 1, `the fields are still sliding in: ${JSON.stringify(moving)}`);

  await page.keyboard.press('Tab');
  const mode = page.getByRole('combobox', { name: 'Answer mode' });
  await expect(mode).toBeFocused();
  // Move past the end of the animation, as elapsed time does.
  await page.evaluate(() => { globalThis.entry.currentTime = 1000; });
  assert.deepEqual(await entryStyle(page), settled, 'the entry animation has ended');

  const { outline, ...space } = await mode.evaluate(node => {
    const style = node.ownerDocument.defaultView.getComputedStyle(node);
    const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const rect = node.getBoundingClientRect();
    const clip = node.closest('[role="tabpanel"]').getBoundingClientRect();
    return { outline: node.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
      above: rect.top - ring - clip.top, below: clip.bottom - rect.bottom - ring };
  });
  assert.ok(outline, 'the control shows a focus ring');
  assert.ok(space.above >= 0 && space.below >= 0, `space around the focus ring in pixels: ${JSON.stringify(space)}`);

  await page.keyboard.press('Shift+Tab');
  await expect(mode).not.toBeFocused();
  assert.deepEqual(await entryStyle(page), settled, 'the entry animation does not replay when focus leaves the fields');
});

test('reduced motion removes the Settings entry animation', async t => {
  const page = await openSettings(t, { reducedMotion: 'reduce' });
  await expect(page.getByRole('combobox', { name: 'Answer mode' })).toBeVisible();
  assert.equal(await page.evaluate(() => globalThis.entry), undefined);
  assert.deepEqual(await entryStyle(page), settled);
});
