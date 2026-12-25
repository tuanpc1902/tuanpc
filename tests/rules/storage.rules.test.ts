import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteObject, ref, uploadBytes } from 'firebase/storage';
import { doc, setDoc, setLogLevel } from 'firebase/firestore';

// Storage rules for the CV file (cv/current.pdf). Needs the Firestore and Storage emulators:
// `npm run test:rules` starts both. The admin check reads /admins in Firestore.
let env: RulesTestEnvironment;

const ADMIN_UID = 'admin-uid';
const USER_UID = 'user-uid';
const MB = 1024 * 1024;

beforeAll(async () => {
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: 'demo-tuanpc-rules-storage',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins', ADMIN_UID), { createdBy: 'console' });
  });
});

const anon = () => env.unauthenticatedContext().storage();
const user = () => env.authenticatedContext(USER_UID).storage();
const admin = () => env.authenticatedContext(ADMIN_UID).storage();

const pdf = (bytes = 1024) => new Uint8Array(bytes).fill(37);
const pdfMeta = { contentType: 'application/pdf' };
const cv = (s: ReturnType<typeof admin>, path = 'cv/current.pdf') => ref(s, path);

const seed = () =>
  env.withSecurityRulesDisabled(async (ctx) => {
    await uploadBytes(ref(ctx.storage(), 'cv/current.pdf'), pdf(), pdfMeta);
  });

describe('storage rules: cv/current.pdf', () => {
  it('admin can upload a small PDF', async () => {
    await assertSucceeds(uploadBytes(cv(admin()), pdf(), pdfMeta));
  });
  it('admin can replace the CV', async () => {
    await seed();
    await assertSucceeds(uploadBytes(cv(admin()), pdf(2048), pdfMeta));
  });
  it('admin can upload a PDF of exactly 5 MB', async () => {
    await assertSucceeds(uploadBytes(cv(admin()), pdf(5 * MB), pdfMeta));
  });
  it('admin cannot upload a file over 5 MB', async () => {
    await assertFails(uploadBytes(cv(admin()), pdf(5 * MB + 1), pdfMeta));
  });
  it('admin cannot upload a file that is not a PDF', async () => {
    await assertFails(uploadBytes(cv(admin()), pdf(), { contentType: 'text/html' }));
    await assertFails(uploadBytes(cv(admin()), pdf(), { contentType: 'image/png' }));
  });
  it('admin cannot upload an empty file', async () => {
    await assertFails(uploadBytes(cv(admin()), new Uint8Array(0), pdfMeta));
  });
  it('admin cannot write to any other path', async () => {
    await assertFails(uploadBytes(cv(admin(), 'cv/other.pdf'), pdf(), pdfMeta));
    await assertFails(uploadBytes(cv(admin(), 'index.html'), pdf(), pdfMeta));
  });
  it('admin can delete the CV', async () => {
    await seed();
    await assertSucceeds(deleteObject(cv(admin())));
  });
  it('a signed-in stranger cannot upload, replace or delete', async () => {
    await assertFails(uploadBytes(cv(user()), pdf(), pdfMeta));
    await seed();
    await assertFails(uploadBytes(cv(user()), pdf(), pdfMeta));
    await assertFails(deleteObject(cv(user())));
  });
  it('a visitor who is not signed in cannot upload or delete', async () => {
    await assertFails(uploadBytes(cv(anon()), pdf(), pdfMeta));
    await seed();
    await assertFails(deleteObject(cv(anon())));
  });
});
