import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Page } from '@playwright/test';
import { translations } from '../../src/lib/translations';

// Tests whose title ends in @mobile also run in the "mobile" project (a Pixel 5 emulation).

// Any Vietnamese letter with a diacritic. English copy must not contain one.
const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Collect console errors and uncaught page errors while a test runs. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

test.describe('homepage', () => {
  test('renders with Firebase unconfigured, one h1, one main @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('h1')).not.toBeEmpty();
    await expect(page.locator('#skills h2')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('does not load Firebase Auth or the Google API loader', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(1000);
    expect(urls.filter((u) => /apis\.google\.com|identitytoolkit|securetoken|AuthContext|AuthLayout/.test(u))).toEqual([]);
  });

  test('skip link is the first tab stop and moves focus to main', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.locator('a.home-skip');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await expect(skip).toHaveAttribute('href', '#main');
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
    await expect(page).toHaveURL(/#main$/);
  });

  test('nav anchors scroll to their sections @mobile', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    // Narrow screens hide the header nav; the hero buttons are the anchors there.
    const navShown = await page.locator('nav.home-nav').isVisible();
    const links = navShown ? page.locator('nav.home-nav a') : page.locator('.home-hero a[href^="#"]');
    const count = await links.count();
    expect(count).toBeGreaterThanOrEqual(navShown ? 3 : 1);
    for (let i = 0; i < count; i++) {
      const link = links.nth(i);
      const id = (await link.getAttribute('href'))!.slice(1);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      // Wait for any smooth scrolling, then the section must sit near the top of the viewport.
      // The last section cannot reach the top because the page ends, so allow that case.
      await expect
        .poll(
          async () =>
            page.locator(`#${id}`).evaluate((el) => {
              const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
              return atBottom || el.getBoundingClientRect().top < 200;
            }),
          { message: `#${id} should be scrolled to the top of the viewport` },
        )
        .toBe(true);
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });

  test('English has no Vietnamese in hero, skills, how-I-work and contact @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await page.locator('button.home-language').click();
    await expect(page.locator('h1')).not.toContainText(VIETNAMESE);
    await expect(page.locator('button.home-language')).toHaveText('Tiếng Việt');

    for (const selector of ['.home-hero', '#skills', '#how-i-work', '#contact']) {
      // The owner's name is a proper noun and keeps its diacritics in every language.
      const text = (await page.locator(selector).innerText()).replace(/Phạm Công Tuấn/g, '');
      expect(text, `${selector} should be English`).not.toMatch(VIETNAMESE);
    }
    expect(errors).toEqual([]);
  });

  test('language switch round-trips back to Vietnamese', async ({ page }) => {
    await page.goto('/');
    const heading = await page.locator('h1').innerText();
    await page.locator('button.home-language').click();
    await expect(page.locator('h1')).not.toHaveText(heading);
    await page.locator('button.home-language').click();
    await expect(page.locator('h1')).toHaveText(heading);
  });

  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    test(`layout at ${width}px: no horizontal scroll, h1 in first screen @mobile`, async ({ page }) => {
      const height = width < 768 ? 800 : 900;
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(page.locator('h1')).toBeVisible();
      const box = (await page.locator('h1').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }
});

test.describe('ghost', () => {
  const transforms = (page: Page) =>
    page.locator('.ghost-pupil').evaluateAll((els) => els.map((el) => (el as SVGElement).style.transform));

  test('has two pupils that follow the pointer', async ({ page }) => {
    await page.goto('/');
    const pupils = page.locator('.home-hero .ghost-pupil');
    await expect(pupils).toHaveCount(2);

    const box = (await page.locator('.home-hero .ghost').boundingBox())!;
    const cy = box.y + box.height / 2;
    const { width } = page.viewportSize()!;

    await page.mouse.move(5, cy);
    await expect.poll(async () => (await transforms(page)).every((t) => t.includes('translate'))).toBe(true);
    const left = await transforms(page);

    await page.mouse.move(width - 5, cy);
    await expect.poll(async () => JSON.stringify(await transforms(page))).not.toBe(JSON.stringify(left));
    const right = await transforms(page);
    expect(right).not.toEqual(left);

    const x = (t: string) => parseFloat(/translate\((-?[\d.]+)px/.exec(t)![1]);
    expect(x(left[0])).toBeLessThan(0);
    expect(x(right[0])).toBeGreaterThan(0);
  });

  test('looks around by itself when nobody points at it', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.home-hero .ghost-pupil')).toHaveCount(2);
    await expect
      .poll(async () => (await transforms(page)).every((t) => t.includes('translate')), { timeout: 9000 })
      .toBe(true);
  });

  test('stays still with prefers-reduced-motion', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', baseURL });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.home-hero .ghost-pupil')).toHaveCount(2);
    const box = (await page.locator('.home-hero .ghost').boundingBox())!;
    await page.mouse.move(5, box.y + box.height / 2);
    await page.mouse.move(page.viewportSize()!.width - 5, box.y + 20);
    // Longer than the ghost's idle delay (3.5 s), so it would be looking around by now.
    await page.waitForTimeout(5000);
    expect((await transforms(page)).every((t) => t === '')).toBe(true);
    await context.close();
  });
});

test.describe('routing', () => {
  test('unknown path shows the 404 page', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/this-page-does-not-exist');
    await expect(page.locator('h1')).toHaveText('404');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await page.locator('.status-page-actions a').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('main')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
});

const ENV = (() => {
  try {
    return readFileSync('.env', 'utf8');
  } catch {
    return '';
  }
})();
const envValue = (name: string) =>
  new RegExp(`^\\s*${name}\\s*=\\s*['"]?([^'"\\r\\n]*)`, 'm').exec(ENV)?.[1]?.trim() ?? '';
const REPO_ALLOWLIST = [
  'spring-test-example',
  'tiembanhkimnhu',
  'user-login-fail-cleanup',
  'giftcraft',
  'Dev-Assistan',
  'Jira-Assistant',
  'slack-reply-thread',
];

async function visibleText(page: Page) {
  return page.locator('body').innerText();
}

test.describe('no invented or private facts @mobile', () => {
  for (const lang of ['vi', 'en'] as const) {
    test(`${lang}: text and markup carry no phone, birth date or retired CV`, async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('h1')).toBeVisible();
      if (lang === 'en') await page.locator('button.home-language').click();
      const text = await visibleText(page);
      const html = await page.content();

      // Phone numbers: Vietnamese mobile formats and any run of 9+ digits (spaces, dots, dashes allowed).
      expect(text).not.toMatch(/(\+84|\b84|\b0)[\s.-]?[1-9]\d{1,2}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/);
      expect(text.replace(/[\s.-]/g, '')).not.toMatch(/\d{9,}/);
      // Birth date: dd/mm/yyyy style, or the words for birthday.
      expect(text).not.toMatch(/\b\d{1,2}[/.-]\d{1,2}[/.-](19|20)\d{2}\b/);
      expect(text).not.toMatch(/ngày sinh|sinh ngày|date of birth|birth ?day|\bDOB\b/i);
      // Retired CV files must not appear anywhere in the rendered page.
      expect(html).not.toMatch(/cv-tuanpc|VMTD/i);
    });
  }

  test('shows only the public contact email, as a mailto link', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const configured = envValue('VITE_CONTACT_EMAIL');
    const text = await visibleText(page);
    const html = await page.content();
    const emails = new Set([...(text + ' ' + html).matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0].toLowerCase()));
    // Allow third-party markup such as "@context" in JSON-LD, which has no domain and does not match.
    expect([...emails].length, `emails found: ${[...emails].join(', ')}`).toBeLessThanOrEqual(1);
    if (configured) {
      expect([...emails]).toEqual([configured.toLowerCase()]);
      await expect(page.locator(`#contact a[href="mailto:${configured}"]`)).toBeVisible();
    }
  });

  test('every external link is https and has rel noopener or noreferrer', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const links = await page.locator('a[href]').evaluateAll((els) =>
      els.map((a) => ({
        href: (a as HTMLAnchorElement).href,
        raw: a.getAttribute('href') ?? '',
        rel: a.getAttribute('rel') ?? '',
        target: a.getAttribute('target') ?? '',
      })),
    );
    for (const link of links) {
      if (link.raw.startsWith('#') || link.raw.startsWith('/') || link.raw.startsWith('mailto:')) continue;
      expect(link.href, 'external links must use https').toMatch(/^https:\/\//);
      expect(link.rel, `${link.href} needs rel`).toMatch(/noopener|noreferrer/);
    }
  });
});

test.describe('links to work samples', () => {
  test('section links point only to allowlisted repositories of the owner', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const hrefs = await page
      .locator('#skills a[href], #how-i-work a[href], #experience a[href]')
      .evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).href));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      const url = new URL(href);
      expect(url.origin, href).toBe('https://github.com');
      const [owner, repo, ...rest] = url.pathname.split('/').filter(Boolean);
      expect(owner.toLowerCase(), href).toBe('tuanpc1902');
      // GitHub repository URLs are case-insensitive.
      expect(REPO_ALLOWLIST.map((r) => r.toLowerCase()), href).toContain(repo.toLowerCase());
      expect(rest, href).toEqual([]);
    }
  });

  test('no link anywhere goes to the live GiftCraft site', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const hosts = await page.locator('a[href]').evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).hostname));
    expect(hosts.filter((h) => /giftcraft/i.test(h))).toEqual([]);
  });
});

test.describe('copy in both languages @mobile', () => {
  const rawKeys = Object.keys(translations.vi).filter((k) => /^[a-z]+[A-Z]/.test(k) && k.length > 6);

  test('section headings match between vi and en, and no raw translation key shows', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const headings = () => page.locator('main h2, main h3').evaluateAll((els) => els.map((e) => `${e.tagName}#${e.closest('section')?.id ?? ''}`));
    const sections = () => page.locator('main section').evaluateAll((els) => els.map((e) => e.id || e.className));

    const viHeadings = await headings();
    const viSections = await sections();
    const viText = await visibleText(page);
    await page.locator('button.home-language').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await headings()).toEqual(viHeadings);
    expect(await sections()).toEqual(viSections);
    const enText = await visibleText(page);

    for (const [name, text] of [['vi', viText], ['en', enText]] as const) {
      const leaked = rawKeys.filter((k) => text.includes(k));
      expect(leaked, `raw translation keys visible in ${name}`).toEqual([]);
      for (const heading of await page.locator('main h1, main h2, main h3').allInnerTexts()) {
        expect(heading.trim(), `${name} heading must not be empty`).not.toBe('');
      }
    }
    // Every heading must change language, otherwise a section stayed untranslated.
    const enHeads = await page.locator('main h2').allInnerTexts();
    await page.locator('button.home-language').click();
    const viHeads = await page.locator('main h2').allInnerTexts();
    expect(enHeads.length).toBe(viHeads.length);
    enHeads.forEach((h, i) => expect(h, `h2 #${i} should differ between languages`).not.toBe(viHeads[i]));
  });
});

test.describe('first screen', () => {
  test('primary contact action is visible without scrolling at 1440x900', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('.home-hero .home-button-main')).toBeInViewport({ ratio: 1 });
  });

  test('on a phone the contact action is in the first screen or one tap away', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const hero = page.locator('.home-hero .home-button-main');
    await expect(hero).toBeVisible();
    // Reachable: either already on screen, or the nav link to #contact is on screen.
    const inView = await hero.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight);
    if (!inView) await expect(page.locator('nav.home-nav a[href="#contact"]')).toBeInViewport();
  });
});

test.describe('touch', () => {
  test('a tap makes the ghost look at it and widen its eyes, within the eye, with no errors', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices['Pixel 5'], locale: 'vi-VN', baseURL });
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.locator('.home-hero .ghost-pupil')).toHaveCount(2);
    const box = (await page.locator('.home-hero .ghost').boundingBox())!;
    await page.touchscreen.tap(box.x + 8, box.y + box.height - 8);
    await expect
      .poll(async () => (await page.locator('.ghost-pupil').evaluateAll((els) => els.map((el) => (el as SVGElement).style.transform)))[0])
      .toMatch(/translate\(.*\)/);
    const [transform] = await page.locator('.ghost-pupil').evaluateAll((els) => els.map((el) => (el as SVGElement).style.transform));
    const [x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(transform)!.slice(1).map(Number);
    expect(Math.hypot(x, y)).toBeLessThanOrEqual(9.01); // never leaves the eye
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
    expect(errors).toEqual([]);
    await context.close();
  });

  test('on touch with reduced motion, a tap changes nothing', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices['Pixel 5'], locale: 'vi-VN', reducedMotion: 'reduce', baseURL });
    const page = await context.newPage();
    await page.goto('/');
    const box = (await page.locator('.home-hero .ghost').boundingBox())!;
    await page.touchscreen.tap(box.x + 8, box.y + box.height - 8);
    await page.waitForTimeout(400);
    const transforms = await page.locator('.ghost-pupil').evaluateAll((els) => els.map((el) => (el as SVGElement).style.transform));
    expect(transforms.every((t) => t === '')).toBe(true);
    await context.close();
  });
});

test.describe('print', () => {
  test('hides the ghost, header controls and footer', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.home-ghost')).toBeHidden();
    await expect(page.locator('button.home-language')).toBeHidden();
    await expect(page.locator('a.home-skip')).toBeHidden();
    await expect(page.locator('.home-hero .home-actions')).toBeHidden();
    // The footer holds the print button, so hiding the footer hides the button too.
    await expect(page.locator('.home-footer')).toBeHidden();
    await expect(page.locator('.home-footer button, .home-footer [data-print]')).toBeHidden();
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#contact')).toBeVisible();
  });
});

test.describe('admin without Firebase', () => {
  test('/admin fails closed and links back to the homepage', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByText('Admin chưa được cấu hình')).toBeVisible();
    await expect(page.locator('.admin-title')).toHaveCount(0);
    await page.getByRole('link', { name: /trang chủ|home/i }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('accessibility (axe wcag2a/2aa/21a/21aa/22aa)', () => {
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  const sizes = { desktop: { width: 1280, height: 900 }, mobile: { width: 390, height: 844 } };

  for (const [name, size] of Object.entries(sizes)) {
    for (const lang of ['vi', 'en'] as const) {
      test(`${name} ${lang} has no violations`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto('/');
        if (lang === 'en') await page.locator('button.home-language').click();
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        const results = await new AxeBuilder({ page }).withTags(tags).analyze();
        expect(
          results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target) })),
        ).toEqual([]);
      });
    }
  }
});
