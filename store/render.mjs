// Renders the Chrome Web Store images from store/src/*.html into store/images/.
//
// Needs playwright-core and its Chromium (installed globally, linked here with
// `npm link playwright-core`). The popup is the extension's own popup.html,
// with chrome.i18n stubbed from _locales/en.
//
// Usage: node store/render.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const messages = JSON.parse(readFileSync(join(here, '../extension/_locales/en/messages.json'), 'utf8'));
const texts = Object.fromEntries(Object.entries(messages).map(([key, value]) => [key, value.message]));

const IMAGES = [
  { src: '1-shots.html', out: 'screenshot-1-shots.png', width: 1280, height: 800 },
  { src: '2-simple.html', out: 'screenshot-2-simple.png', width: 1280, height: 800 },
  { src: '3-safe.html', out: 'screenshot-3-safe.png', width: 1280, height: 800 },
  { src: 'promo-small.html', out: 'promo-small-440x280.png', width: 440, height: 280 },
];

const browser = await chromium.launch();
try {
  for (const image of IMAGES) {
    const page = await browser.newPage({ viewport: { width: image.width, height: image.height } });
    await page.addInitScript((strings) => {
      window.chrome = { i18n: { getUILanguage: () => 'en', getMessage: (key) => strings[key] || '' } };
    }, texts);
    await page.goto(pathToFileURL(join(here, 'src', image.src)).href);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: join(here, 'images', image.out) });
    await page.close();
    console.log('store/images/' + image.out);
  }
} finally {
  await browser.close();
}
