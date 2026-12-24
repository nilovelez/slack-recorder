// Renders the Chrome Web Store images into store/images/: the four screenshots
// (1280x800) of store/src/slides.html and the image social networks show for
// the website (1200x630), in English (en/) and Spanish (es/), and the small
// promo tile.
//
// Needs playwright-core and its Chromium (installed globally, linked here with
// `npm link playwright-core`).
//
// Usage: node store/render.mjs
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const url = (name) => pathToFileURL(join(here, 'src', name)).href;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(url('slides.html'));
  for (const lang of ['en', 'es']) {
    const messages = JSON.parse(readFileSync(join(here, '../extension/_locales', lang, 'messages.json'), 'utf8'));
    await page.evaluate(([language, texts]) => {
      document.documentElement.lang = language;
      for (const el of document.querySelectorAll('[data-message]')) {
        // "Saved to Downloads: $FILE$" without the file name.
        el.textContent = texts[el.dataset.message].message.replace(/: \$FILE\$$/, '');
      }
    }, [lang, messages]);
    mkdirSync(join(here, 'images', lang), { recursive: true });
    for (const slide of await page.locator('.slide').all()) {
      const file = join('images', lang, `${await slide.getAttribute('id')}.png`);
      await slide.screenshot({ path: join(here, file) });
      console.log(`store/${file}`);
    }
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto(url('social.html'));
  for (const lang of ['en', 'es']) {
    await page.evaluate((language) => { document.documentElement.lang = language; }, lang);
    await page.screenshot({ path: join(here, 'images', lang, 'social.png') });
    console.log(`store/images/${lang}/social.png`);
  }
  await page.setViewportSize({ width: 440, height: 280 });
  await page.goto(url('promo-small.html'));
  await page.screenshot({ path: join(here, 'images/promo-small-440x280.png') });
  console.log('store/images/promo-small-440x280.png');
} finally {
  await browser.close();
}
