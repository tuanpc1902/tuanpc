import { expect, test, type Page } from '@playwright/test';

// Needs the Auth, Firestore and Storage emulators (`npm run test:e2e:admin` starts them).
// The PDF is built here in memory; no CV file lives in the repository.
const PROJECT = 'demo-tuanpc-e2e';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const STORAGE = 'http://127.0.0.1:9199';
const BUCKET = 'demo-tuanpc-e2e.appspot.com';
const PASSWORD = 'test-password-123';
const SHOTS = process.env.ADMIN_SHOTS;

function tinyPdf(text: string): Buffer {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${`BT /F1 18 Tf 20 100 Td (${text}) Tj ET`.length} >>\nstream\nBT /F1 18 Tf 20 100 Td (${text}) Tj ET\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => (out += `${String(o).padStart(10, '0')} 00000 n \n`));
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

async function signInAsAdmin(page: Page) {
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`${STORAGE}/v0/b/${BUCKET}/o/cv%2Fcurrent.pdf`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'cv@example.test', password: PASSWORD, returnSecureToken: true }),
  });
  const { localId } = await res.json();
  await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/admins?documentId=${localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { note: { stringValue: 'e2e' } } }),
  });
  await page.goto('/admin/login');
  await page.getByPlaceholder('Email').fill('cv@example.test');
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('.admin-title')).toBeVisible();
}

async function storedCvUrl(): Promise<string> {
  const res = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/constants/main`, {
    headers: { Authorization: 'Bearer owner' },
  });
  if (!res.ok) return '';
  const doc = await res.json();
  return doc.fields?.CV_URL?.stringValue ?? '';
}

const objectExists = async () =>
  (await fetch(`${STORAGE}/v0/b/${BUCKET}/o/cv%2Fcurrent.pdf`, { headers: { Authorization: 'Bearer owner' } })).ok;

test.use({ viewport: { width: 1280, height: 900 } });

test('upload, preview, show, hide, replace and delete the CV', async ({ page }) => {
  await signInAsAdmin(page);
  await page.goto('/admin/cv');
  await expect(page.getByText(/Chưa có CV|No CV yet/).first()).toBeVisible();

  // The public page hides the button while there is no CV
  const input = page.locator('#cv-file');

  // Not a PDF: refused before anything is sent
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText(/không phải PDF|not a PDF/);
  // A web page renamed to .pdf is refused by its content
  await input.setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html></html>') });
  await expect(page.getByRole('alert')).toContainText(/không phải PDF thật|not a real PDF/);
  // Too big
  await input.setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(5 * 1024 * 1024 + 1, 37) });
  await expect(page.getByRole('alert')).toContainText(/quá lớn|too large/);
  expect(await objectExists()).toBe(false);

  // A real PDF shows a preview first; nothing is uploaded yet
  await input.setInputFiles({ name: 'my-cv.pdf', mimeType: 'application/pdf', buffer: tinyPdf('First CV') });
  await expect(page.locator('.cv-preview canvas')).toBeVisible();
  expect(await objectExists()).toBe(false);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/cv-preview.png`, fullPage: true });

  // Upload but keep the button hidden
  await page.getByRole('button', { name: /giữ nút ẩn|keep the button hidden/ }).click();
  await expect(page.getByRole('status').first()).toContainText(/Đã tải CV lên|CV uploaded/);
  expect(await objectExists()).toBe(true);
  const toggle = page.getByRole('switch');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await page.waitForTimeout(1200);
  expect(await storedCvUrl()).toBe('');

  // Turn the button on
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect.poll(storedCvUrl).toContain('cv%2Fcurrent.pdf');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/cv-shown.png`, fullPage: true });

  // The homepage now offers the CV
  const home = await page.context().newPage();
  await home.goto('/');
  await expect(home.locator('.home-button', { hasText: /Xem CV|View CV/ })).toBeVisible();
  await home.close();

  // Replace it
  const firstUrl = await storedCvUrl();
  await page.locator('#cv-file').setInputFiles({ name: 'second.pdf', mimeType: 'application/pdf', buffer: tinyPdf('Second CV') });
  await expect(page.locator('.cv-preview canvas').last()).toBeVisible();
  await page.getByRole('button', { name: /Tải lên và thay CV|Upload and replace the CV/ }).click();
  await expect(page.getByRole('status').first()).toContainText(/Đã tải CV lên|CV uploaded/);
  await expect.poll(storedCvUrl).not.toBe(firstUrl);
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  // Turn it off again
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect.poll(storedCvUrl).toBe('');
  const home2 = await page.context().newPage();
  await home2.goto('/');
  await expect(home2.locator('.home-button').first()).toBeVisible();
  await expect(home2.locator('.home-button', { hasText: /Xem CV|View CV/ })).toHaveCount(0);
  await home2.close();

  // Delete it, with a confirmation first
  await page.getByRole('button', { name: /^(Xoá CV|Delete CV)$/ }).click();
  await page.getByRole('button', { name: /^(Xoá CV|Delete CV)$/ }).last().click();
  await expect(page.getByRole('status').first()).toContainText(/Đã xoá CV|CV deleted/);
  expect(await objectExists()).toBe(false);
  await expect(page.getByText(/Chưa có CV|No CV yet/).first()).toBeVisible();
});
