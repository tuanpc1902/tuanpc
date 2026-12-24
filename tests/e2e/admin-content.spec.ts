import { expect, test, type Page } from '@playwright/test';

// Needs the Firebase emulators, like admin.spec.ts (`npm run test:e2e:admin` starts them).
// Set ADMIN_SHOTS to a folder to also save screenshots of the two screens.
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
    body: JSON.stringify({ email: 'content@example.test', password: PASSWORD, returnSecureToken: true }),
  });
  const { localId } = await res.json();
  await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/admins?documentId=${localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { note: { stringValue: 'e2e' } } }),
  });
  await page.goto('/admin/login');
  await page.getByPlaceholder('Email').fill('content@example.test');
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('.admin-title')).toBeVisible();
}

async function storedDocument(path: string): Promise<string> {
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    headers: { Authorization: 'Bearer owner' },
  });
  return res.ok ? JSON.stringify(await res.json()) : '';
}

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

test.describe('homepage text', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('an edited sentence is saved and the homepage shows it', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/content');
    await expect(page.getByRole('heading', { name: 'Giới thiệu đầu trang', exact: true })).toBeVisible();
    await shot(page, 'content-desktop');

    // Find the field by what the person remembers, not by a technical key
    await page.getByLabel('Tìm chữ cần sửa').fill('ban dang tuyen');
    await expect(page.getByText('Có 1 ô chữ')).toBeVisible();

    const field = page.getByLabel('Tiêu đề mục Liên hệ (Tiếng Việt)');
    await expect(page.getByRole('region', { name: /chưa lưu/ })).toHaveCount(0);
    await field.fill('Chữ thử nghiệm từ trang quản trị');
    await expect(page.getByRole('region', { name: '1 ô chưa lưu' })).toBeVisible();
    await expect(page.getByText('Mặc định:')).toBeVisible();
    await shot(page, 'content-dirty');

    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText('Đã lưu 1 ô.')).toBeVisible();
    await expect(page.getByRole('region', { name: /chưa lưu/ })).toHaveCount(0);
    await expect.poll(() => storedDocument('translations/main'), { timeout: 15_000 }).toContain('Chữ thử nghiệm từ trang quản trị');

    await page.goto('/');
    await expect(page.locator('#contact-title')).toHaveText('Chữ thử nghiệm từ trang quản trị');
  });

  test('restoring the default brings the original sentence back', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/content');
    await page.getByLabel('Tìm chữ cần sửa').fill('Tiêu đề mục Liên hệ');
    const field = page.getByLabel('Tiêu đề mục Liên hệ (Tiếng Việt)');
    const original = await field.inputValue();
    await field.fill('Tạm thời');
    await page.getByRole('button', { name: 'Khôi phục mặc định cho “Tiêu đề mục Liên hệ” (Tiếng Việt)' }).click();
    await expect(field).toHaveValue(original);
    // back to what is saved, so nothing is left to save
    await expect(page.getByRole('region', { name: /chưa lưu/ })).toHaveCount(0);
  });

  test('losing a slot such as {experience} is flagged, and an empty field blocks saving', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/content');
    await page.getByLabel('Tìm chữ cần sửa').fill('Đoạn giới thiệu');
    const intro = page.getByLabel('Đoạn giới thiệu (Tiếng Việt)');
    await expect(page.getByText('Thiếu {experience}')).toHaveCount(0);
    await intro.fill('Tôi là một lập trình viên web.');
    await expect(page.getByText(/Thiếu \{experience\}\. Trang chủ thay \{experience\} bằng số năm kinh nghiệm/)).toBeVisible();

    await intro.fill('');
    await expect(page.getByText('Ô này đang trống.')).toBeVisible();
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText(/Chưa lưu được\. Còn 1 ô trống/)).toBeVisible();

    await page.getByRole('button', { name: 'Bỏ thay đổi' }).click();
    await expect(page.getByRole('region', { name: /chưa lưu/ })).toHaveCount(0);
    await expect(intro).toHaveValue(/\{experience\}/);
  });

  test('a search with no match says so', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/content');
    await page.getByLabel('Tìm chữ cần sửa').fill('zzzqqq');
    await expect(page.getByText('Không có ô nào khớp với “zzzqqq”.')).toBeVisible();
  });
});

test.describe('profile and links', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('a valid email is saved and shows as a mailto link on the homepage', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/profile');
    await expect(page.getByLabel('Email công khai')).toBeVisible();
    await shot(page, 'profile-desktop');

    await page.getByLabel('Email công khai').fill('khong-phai-email');
    await page.getByLabel('Email công khai').blur();
    await expect(page.getByText('Email chưa đúng dạng')).toBeVisible();
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText('Chưa lưu được. Hãy sửa các ô báo lỗi.')).toBeVisible();

    await page.getByLabel('Email công khai').fill('hr-test@example.test');
    await expect(page.getByText('Email chưa đúng dạng')).toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: 'Hiện trong bảng tóm tắt' }).getByText('Đang hiện')).toBeVisible();
    await shot(page, 'profile-dirty');

    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText('Đã lưu. Trang chủ sẽ cập nhật sau vài giây.')).toBeVisible();
    await expect.poll(() => storedDocument('constants/main'), { timeout: 15_000 }).toContain('hr-test@example.test');

    await page.goto('/');
    await expect(page.locator('#contact a[href="mailto:hr-test@example.test"]')).toBeVisible();
  });

  test('a link that is not https is refused, and an empty email is shown as hidden', async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto('/admin/profile');
    const github = page.getByLabel('Liên kết GitHub');
    await github.fill('http://github.com/ten');
    await github.blur();
    await expect(page.getByText(/Liên kết phải bắt đầu bằng https:\/\//)).toBeVisible();
    await expect(page.getByText('Chưa hợp lệ, chưa lưu được')).toBeVisible();

    await github.fill('https://github.com/ten');
    await expect(page.getByText(/Liên kết phải bắt đầu bằng https:\/\//)).toHaveCount(0);

    await page.getByRole('button', { name: 'Bỏ thay đổi' }).click();
    await expect(page.getByRole('region', { name: /chưa lưu/ })).toHaveCount(0);

    // An empty email hides the email everywhere on the homepage
    await page.getByLabel('Email công khai').fill('');
    await expect(page.getByRole('listitem').filter({ hasText: 'Hiện trong bảng tóm tắt' }).getByText('Đang ẩn vì để trống')).toBeVisible();
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('both screens fit 390px without sideways scrolling', async ({ page }) => {
    await signInAsAdmin(page);
    for (const [path, name] of [['content', 'content-phone'], ['profile', 'profile-phone']] as const) {
      await page.goto(`/admin/${path}`);
      await expect(page.locator('.admin-title')).toBeVisible();
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await shot(page, name);
    }
  });
});
