// Renders scripts/og/template.html with Playwright's Chromium into the committed images:
//   public/og.png (1200x630 share preview), public/apple-touch-icon.png (180),
//   public/icon-192.png and public/icon-512.png (web manifest).
// Run `npm run generate:og` after changing the template. Needs Playwright (already installed in CI images).
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const template = pathToFileURL(path.join(root, 'scripts', 'og', 'template.html')).href;
const out = (name) => path.join(root, 'public', name);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(template);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out('og.png') });

  await page.evaluate(() => document.body.classList.add('icon'));
  // Square the card so the icon variant is a centered ghost on ink, then render at each size.
  for (const [size, file] of [[180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png']]) {
    const icon = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await icon.goto(template);
    await icon.evaluate(() => document.body.classList.add('icon'));
    await icon.addStyleTag({
      content: `html,body,.card{width:${size}px!important;height:${size}px!important}`,
    });
    await icon.setViewportSize({ width: size, height: size });
    await icon.screenshot({ path: out(file) });
    await icon.close();
  }
  console.log('Wrote og.png, apple-touch-icon.png, icon-192.png, icon-512.png to public/');
} finally {
  await browser.close();
}
