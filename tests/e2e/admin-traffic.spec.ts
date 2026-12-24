import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Needs the Auth and Firestore emulators (`npm run test:e2e:admin` starts them).
// Set ADMIN_SHOTS to a folder to also save screenshots.
const PROJECT = 'demo-tuanpc-e2e';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const DOCS = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
const PASSWORD = 'test-password-123';
const SHOTS = process.env.ADMIN_SHOTS;
const DAY = 24 * 60 * 60 * 1000;

async function reset() {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
}

async function addEvent(type: string, daysAgo: number) {
  // Noon, so a clock a few hours off never moves the event to another local day
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const at = new Date(d.getTime() - daysAgo * DAY).toISOString();
  const res = await fetch(`${DOCS}/analytics_events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { type: { stringValue: type }, timestamp: { timestampValue: at } } }),
  });
  expect(res.ok).toBe(true);
}

async function signInAsAdmin(page: Page) {
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'traffic@example.test', password: PASSWORD, returnSecureToken: true }),
  });
  const { localId } = await res.json();
  await fetch(`${DOCS}/admins?documentId=${localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { note: { stringValue: 'e2e' } } }),
  });
  await page.goto('/admin/login');
  await page.getByPlaceholder('Email').fill('traffic@example.test');
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('.admin-title')).toBeVisible();
}

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

test.beforeEach(reset);

test('with no events the page says so and shows no numbers', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signInAsAdmin(page);
  await page.goto('/admin/traffic');
  await expect(page.getByText(/Chưa có lượt truy cập nào|No visits yet/)).toBeVisible();
  await expect(page.locator('.traffic-tile')).toHaveCount(0);
  await shot(page, 'traffic-empty');
});

test.describe('with events', () => {
  test.beforeEach(async () => {
    // Last 30 days: 4 opens, 2 downloads, 1 GitHub click. The 30 days before: 2 opens, 2 downloads.
    for (const d of [0, 1, 1, 12]) await addEvent('cv_open', d);
    for (const d of [3, 20]) await addEvent('cv_download', d);
    await addEvent('profile_github_click', 5);
    for (const d of [35, 50]) await addEvent('cv_open', d);
    for (const d of [40, 41]) await addEvent('cv_download', d);
    await addEvent('project_click', 2); // a retired event type is ignored
  });

  test('shows totals, the change against the previous period, and a chart', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInAsAdmin(page);
    await page.goto('/admin/traffic');

    const tile = (name: RegExp) => page.locator('.traffic-tile', { hasText: name });
    await expect(tile(/Lượt mở CV|CV opens/).locator('.traffic-tile-value')).toHaveText('4');
    await expect(tile(/Lượt mở CV|CV opens/)).toContainText(/Tăng 2 \(100%\)|Up 2 \(100%\)/);
    await expect(tile(/Lượt tải CV|CV downloads/).locator('.traffic-tile-value')).toHaveText('2');
    await expect(tile(/Lượt tải CV|CV downloads/)).toContainText(/Bằng kỳ trước|Same as/);
    await expect(tile(/Lượt bấm GitHub|GitHub clicks/).locator('.traffic-tile-value')).toHaveText('1');
    await expect(tile(/Lượt bấm GitHub|GitHub clicks/)).toContainText(/Kỳ trước chưa có|None in the previous/);

    await expect(page.locator('.traffic-chart svg[role="img"]')).toBeVisible();
    await expect(page.locator('.traffic-bar')).toHaveCount(3); // opens fall on 3 different days: 0, 1 and 12 days ago
    await shot(page, 'traffic-desktop');

    // 7 days: the 12-day-old open drops out
    await page.getByRole('button', { name: /^(7 ngày|7 days)$/ }).click();
    await expect(tile(/Lượt mở CV|CV opens/).locator('.traffic-tile-value')).toHaveText('3');

    // Switching the metric changes the chart title
    await tile(/Lượt tải CV|CV downloads/).click();
    await expect(page.getByRole('heading', { name: /Lượt tải CV|CV downloads/ })).toBeVisible();

    // The table has the same numbers
    await page.getByText(/Xem dưới dạng bảng|View as a table/).click();
    await expect(page.locator('.traffic-table tfoot')).toContainText('3');
    await expect(page.locator('.traffic-table tfoot td').nth(1)).toHaveText('1');
  });

  test('works on a phone without sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await signInAsAdmin(page);
    await page.goto('/admin/traffic');
    await expect(page.locator('.traffic-tile').first()).toBeVisible();
    await shot(page, 'traffic-phone');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const button of await page.locator('.traffic-section button').all()) {
      const box = await button.boundingBox();
      if (box) expect(box.height).toBeGreaterThanOrEqual(43.5);
    }
  });

  test('axe finds no WCAG A or AA problems', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInAsAdmin(page);
    await page.goto('/admin/traffic');
    await expect(page.locator('.traffic-tile').first()).toBeVisible();
    await page.getByText(/Xem dưới dạng bảng|View as a table/).click();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).include('.traffic-section').analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  });
});
