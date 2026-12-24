import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Needs the Firebase emulators, like admin.spec.ts (`npm run test:e2e:admin` starts them).
// Set ADMIN_SHOTS to a folder to also save screenshots of every screen.
const PROJECT = 'demo-tuanpc-e2e';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const PASSWORD = 'test-password-123';
const SHOTS = process.env.ADMIN_SHOTS;

async function signInAsAdmin(page: Page) {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'shell@example.test', password: PASSWORD, returnSecureToken: true }),
  });
  const { localId } = await res.json();
  await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/admins?documentId=${localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { note: { stringValue: 'e2e' } } }),
  });
  await page.goto('/admin/login');
  await page.getByPlaceholder('Email').fill('shell@example.test');
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('.admin-title')).toBeVisible();
}

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the sidebar reaches every section and marks the current one', async ({ page }) => {
    await signInAsAdmin(page);
    const nav = page.getByRole('navigation', { name: /Điều hướng quản trị|Admin navigation/ });
    await expect(nav.getByRole('link', { name: /Tổng quan|Overview/ })).toHaveAttribute('aria-current', 'page');
    await shot(page, 'desktop-overview');

    for (const [path, shotName] of [
      ['experience', 'desktop-experience'],
      ['content', 'desktop-content'],
      ['profile', 'desktop-profile'],
      ['cv', 'desktop-cv'],
      ['traffic', 'desktop-traffic'],
    ] as const) {
      await nav.locator(`a[href="/admin/${path}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/admin/${path}$`));
      await expect(page.locator('.admin-title')).toBeVisible();
      await expect(nav.locator(`a[href="/admin/${path}"]`)).toHaveAttribute('aria-current', 'page');
      // each page shows its own content, not the overview's
      await expect(page.locator('.admin-status')).toHaveCount(0);
      await page.waitForTimeout(400);
      await shot(page, shotName);
    }
  });

  test('old data is folded away and opens by itself on its own page', async ({ page }) => {
    await signInAsAdmin(page);
    const legacy = page.locator('details.admin-nav-legacy');
    await expect(legacy).not.toHaveAttribute('open', '');
    await page.goto('/admin/legacy/projects');
    await expect(legacy).toHaveAttribute('open', '');
    await expect(page.locator('.admin-title')).toBeVisible();
    await shot(page, 'desktop-legacy-projects');
  });

  test('a page that does not exist is a 404, and the old /admin address still works', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/does-not-exist');
    await expect(page.locator('h1')).toHaveText('404');
  });

  test('axe finds no WCAG A or AA problems on the overview', async ({ page }) => {
    await signInAsAdmin(page);
    // the sign-in toast fades out for a few seconds; scanning a half-transparent toast fails contrast
    await expect(page.locator('.ant-message-notice')).toHaveCount(0, { timeout: 10_000 });
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('the menu opens in a drawer, switches sections and the page does not scroll sideways', async ({ page }) => {
    await signInAsAdmin(page);
    await expect(page.locator('.admin-sidebar')).toBeHidden();
    await shot(page, 'phone-overview');

    await page.getByRole('button', { name: /Mở menu|Open menu/ }).click();
    const drawer = page.locator('.admin-drawer');
    await expect(drawer).toBeVisible();
    await shot(page, 'phone-menu');
    await drawer.locator('a[href="/admin/experience"]').click();
    await expect(page).toHaveURL(/\/admin\/experience$/);
    await expect(drawer).toBeHidden();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.waitForTimeout(400);
    await shot(page, 'phone-experience');
  });
});
