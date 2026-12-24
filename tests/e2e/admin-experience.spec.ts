import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Needs the Firebase emulators (`npm run test:e2e:admin` starts them). Set ADMIN_SHOTS to a folder to save screenshots.
const PROJECT = 'demo-tuanpc-e2e';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const DOCS = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
const PASSWORD = 'test-password-123';
const SHOTS = process.env.ADMIN_SHOTS;

async function signInAsAdmin(page: Page) {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'experience@example.test', password: PASSWORD, returnSecureToken: true }),
  });
  const { localId } = await res.json();
  await fetch(`${DOCS}/admins?documentId=${localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { note: { stringValue: 'e2e' } } }),
  });
  await page.goto('/admin/login');
  await page.getByPlaceholder('Email').fill('experience@example.test');
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('.admin-title')).toBeVisible();
}

/** A job written the way the old editor did: no date fields at all. */
async function seedLegacyJob() {
  const str = (stringValue: string) => ({ stringValue });
  const loc = (vi: string, en: string) => ({ mapValue: { fields: { vi: str(vi), en: str(en) } } });
  const res = await fetch(`${DOCS}/experience?documentId=job-0`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({
      fields: {
        id: str('legacy-1'),
        order: { integerValue: '0' },
        company: str('Cong ty cu'),
        period: loc('2021 - 2023', '2021 - 2023'),
        role: loc('Lập trình viên cũ', 'Old developer'),
        highlights: { arrayValue: { values: [loc('Việc cũ', 'Old work')] } },
      },
    }),
  });
  expect(res.ok, await res.clone().text()).toBe(true);
}

/** Same arithmetic as experienceText(), written out so the test does not borrow the code under test. */
const monthsSince = (year: number, month: number) => {
  const now = new Date();
  return (now.getFullYear() - year) * 12 + now.getMonth() - (month - 1);
};
const viText = (months: number) => {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} năm`, m && `${m} tháng`].filter(Boolean).join(' ');
};

/** The job card that is open for editing; closed cards keep their fields hidden in the page. */
const open = (page: Page) => page.locator('.exp-card.is-open');

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

test.describe('experience section (desktop)', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('an empty list says what to do and the homepage keeps the default start', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/experience');
    await expect(page.getByText('Chưa có công việc nào').first()).toBeVisible();
    await expect(page.getByText(/chưa có công việc nào nhập tháng bắt đầu/i)).toBeVisible();
    await expect(page.locator('.admin-savebar')).toHaveCount(0);
    await shot(page, 'exp-desktop-empty');
  });

  test('adding a job with a start month updates the years, the preview and the homepage', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/experience');
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();

    await open(page).getByLabel('Công ty', { exact: true }).fill('Công ty thử nghiệm');
    await open(page).getByLabel('Vị trí (Tiếng Việt)').fill('Lập trình viên Java');
    await open(page).getByLabel('Vị trí (Tiếng Anh)').fill('Java developer');
    await open(page).getByLabel('Bắt đầu (tháng/năm)').fill('2020-01');
    await open(page).getByLabel('Đang làm ở đây').check();
    await page.getByRole('button', { name: 'Thêm ý' }).click();
    await open(page).getByLabel('Ý 1 (Tiếng Việt)').fill('Viết và kiểm thử API');
    await open(page).getByLabel('Ý 1 (Tiếng Anh)').fill('Wrote and tested APIs');

    // years follow the start month while the draft is still unsaved
    await expect(page.locator('.exp-years')).toHaveText(viText(monthsSince(2020, 1)));
    // the preview is the real homepage section, with the period built from the dates
    const preview = page.getByTestId('experience-preview');
    await expect(preview.locator('.home-job-period')).toHaveText('01/2020 - nay');
    await expect(preview.locator('h3')).toHaveText('Lập trình viên Java');
    await preview.scrollIntoViewIfNeeded();
    await shot(page, 'exp-desktop-filled');

    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(preview.locator('.home-job-period')).toHaveText('Jan 2020 - present');
    await expect(preview.locator('h3')).toHaveText('Java developer');

    await expect(page.locator('.admin-savebar')).toBeVisible();
    await page.locator('.admin-savebar').getByRole('button', { name: 'Lưu' }).click();
    await expect(page.locator('.ant-message').getByText('Đã lưu')).toBeVisible();
    await expect(page.locator('.admin-savebar')).toHaveCount(0);

    // saved to Firestore with the new fields, and the period built from the dates
    const stored = await (await fetch(`${DOCS}/experience/job-0`)).json();
    expect(stored.error, JSON.stringify(stored)).toBeUndefined();
    expect(stored.fields.start.stringValue).toBe('2020-01');
    expect(stored.fields.current.booleanValue).toBe(true);
    expect(stored.fields.end).toBeUndefined();
    expect(stored.fields.period.mapValue.fields.vi.stringValue).toBe('01/2020 - nay');

    // the public page counts from the earliest start month
    await page.goto('/');
    const expected = viText(monthsSince(2020, 1));
    await expect(page.locator('.home-facts dd', { hasText: expected })).toBeVisible();
    await expect(page.locator('.home-hero-text p').first()).toContainText(expected);
    await expect(page.locator('#experience .home-job-period')).toHaveText('01/2020 - nay');
  });

  test('a job saved without dates still shows, and years keep the default start', async ({ page }) => {
    await signInAsAdmin(page);
    await seedLegacyJob();
    await page.goto('/admin/experience');
    await expect(page.locator('.exp-summary strong', { hasText: 'Lập trình viên cũ' })).toBeVisible();
    await expect(page.getByText('Chưa có tháng bắt đầu')).toBeVisible();
    await expect(page.locator('.admin-savebar')).toHaveCount(0); // opening a legacy job is not a change
    await expect(page.locator('.exp-years')).toHaveText(viText(monthsSince(2022, 4)));
    await expect(page.getByTestId('experience-preview').locator('.home-job-period')).toHaveText('2021 - 2023');
    await shot(page, 'exp-desktop-legacy');

    await page.goto('/');
    await expect(page.locator('#experience .home-job-period')).toHaveText('2021 - 2023');
    await expect(page.locator('.home-facts dd', { hasText: viText(monthsSince(2022, 4)) })).toBeVisible();
  });

  test('moving a job and discarding bring back the saved list', async ({ page }) => {
    await signInAsAdmin(page);
    await seedLegacyJob();
    await page.goto('/admin/experience');
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    await open(page).getByLabel('Công ty', { exact: true }).fill('Việc mới');
    await page.getByRole('button', { name: /^Chuyển xuống: Việc mới/ }).click();
    await expect(page.locator('.exp-card').nth(1)).toContainText('Việc mới');
    await expect(page.locator('.admin-savebar')).toBeVisible();

    await page.locator('.admin-savebar').getByRole('button', { name: 'Hoàn tác' }).click();
    await page.locator('.ant-modal-confirm').getByRole('button', { name: 'Hoàn tác' }).click();
    await expect(page.locator('.exp-card')).toHaveCount(1);
    await expect(page.locator('.admin-savebar')).toHaveCount(0);
  });

  test('an end month before the start blocks saving and shows where', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/experience');
    await page.getByRole('button', { name: 'Thêm công việc' }).first().click();
    await open(page).getByLabel('Công ty', { exact: true }).fill('Công ty A');
    await open(page).getByLabel('Vị trí (Tiếng Việt)').fill('Dev');
    await open(page).getByLabel('Bắt đầu (tháng/năm)').fill('2024-05');
    await open(page).getByLabel('Kết thúc (tháng/năm)').fill('2024-04');
    await page.locator('.admin-savebar').getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Tháng kết thúc phải sau tháng bắt đầu')).toBeVisible();
    await expect(page.getByText('Có lỗi cần sửa')).toBeVisible();
    await expect(page.locator('.admin-savebar')).toBeVisible();
    const stored = await fetch(`${DOCS}/experience/job-0`);
    expect(stored.status).toBe(404);
  });

  test('axe finds no WCAG A or AA problems with a job open', async ({ page }) => {
    await signInAsAdmin(page);
    await seedLegacyJob();
    await page.goto('/admin/experience');
    await page.locator('.exp-toggle').first().click();
    await expect(open(page).getByLabel('Công ty', { exact: true })).toBeVisible();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
});

test.describe('experience section (phone)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('fits 390px wide and keeps every button at least 44px', async ({ page }) => {
    await signInAsAdmin(page);
    await seedLegacyJob();
    await page.goto('/admin/experience');
    await page.locator('.exp-toggle').first().click();
    await page.getByRole('button', { name: 'Thêm ý' }).click();
    await page.waitForTimeout(300);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#admin-main button, #admin-main input:not([type=checkbox]), #admin-main textarea')]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ label: el.getAttribute('aria-label') || el.textContent?.trim() || el.id, h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width }))
        .filter((box) => box.h < 43.5 || box.w < 43.5)
    );
    expect(small).toEqual([]);
    await shot(page, 'exp-phone-open');
  });
});
