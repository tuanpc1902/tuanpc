import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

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
  test('renders with Firebase unconfigured, one h1, one main', async ({ page }) => {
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

  test('nav anchors scroll to their sections', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const links = page.locator('nav.home-nav a');
    const count = await links.count();
    expect(count).toBeGreaterThanOrEqual(3);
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

  test('English has no Vietnamese in hero, skills, how-I-work and contact', async ({ page }) => {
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

  for (const width of [320, 390, 768, 1024, 1280, 1920]) {
    test(`no horizontal scroll at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.locator('h1')).toBeVisible();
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

  test('stays still with prefers-reduced-motion', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', baseURL });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.home-hero .ghost-pupil')).toHaveCount(2);
    const box = (await page.locator('.home-hero .ghost').boundingBox())!;
    await page.mouse.move(5, box.y + box.height / 2);
    await page.mouse.move(page.viewportSize()!.width - 5, box.y + 20);
    await page.waitForTimeout(300);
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
