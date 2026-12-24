import { expect, test, type Page } from '@playwright/test';

// Needs the Firebase Auth and Firestore emulators (`npm run test:e2e:admin` starts them) and a
// build made with VITE_FIREBASE_EMULATOR=true (playwright.admin.config.ts does that).
const PROJECT = 'demo-tuanpc-e2e';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const PASSWORD = 'test-password-123';

async function resetEmulators() {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
}

async function createUser(email: string): Promise<string> {
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });
  expect(res.ok).toBe(true);
  return (await res.json()).localId;
}

/** Same as creating /admins/{uid} by hand in the Firebase Console: "Bearer owner" skips the rules. */
async function makeAdmin(uid: string) {
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/admins?documentId=${uid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { note: { stringValue: 'e2e' } } }),
  });
  expect(res.ok).toBe(true);
}

async function signIn(page: Page, email: string) {
  await page.getByPlaceholder('Email').fill(email);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
}

test.beforeEach(async () => {
  await resetEmulators();
});

test('a visitor going to /admin is sent to the login page', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.locator('.login-card')).toBeVisible();
  await expect(page.locator('.admin-title')).toHaveCount(0);
});

test('there is no signup page or signup link', async ({ page }) => {
  for (const path of ['/admin/signup', '/admin/register', '/signup', '/register']) {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveText('404');
  }
  await page.goto('/admin/login');
  await expect(page.locator('.login-card')).toBeVisible();
  await expect(page.getByText(/sign.?up|register|create account|đăng ký|tạo tài khoản/i)).toHaveCount(0);
  await expect(page.locator('a[href*="signup" i], a[href*="register" i]')).toHaveCount(0);
});

test('a signed-in stranger is blocked from the panel, even after reload', async ({ page }) => {
  await createUser('stranger@example.test');
  await page.goto('/admin/login');
  await signIn(page, 'stranger@example.test');

  await expect(page.getByText(/Không có quyền truy cập|Access denied/)).toBeVisible();
  await expect(page.locator('.admin-title')).toHaveCount(0);

  await page.goto('/admin');
  await expect(page.getByText(/Không có quyền truy cập|Access denied/)).toBeVisible();
  await expect(page.locator('.admin-title')).toHaveCount(0);
});

test('an admin reaches the panel and stays after reload', async ({ page }) => {
  const uid = await createUser('admin@example.test');
  await makeAdmin(uid);

  await page.goto('/admin/login');
  await signIn(page, 'admin@example.test');

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator('.admin-title')).toBeVisible();
  await expect(page.getByText(/Không có quyền truy cập|Access denied/)).toHaveCount(0);

  await page.reload();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator('.admin-title')).toBeVisible();
});

test('after the saved session is cleared, the panel needs a new login', async ({ page }) => {
  const uid = await createUser('admin2@example.test');
  await makeAdmin(uid);
  await page.goto('/admin/login');
  await signIn(page, 'admin2@example.test');
  await expect(page.locator('.admin-title')).toBeVisible();

  await page.evaluate(() => indexedDB.deleteDatabase('firebaseLocalStorageDb'));
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
});
