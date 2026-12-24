import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, setLogLevel, updateDoc } from 'firebase/firestore';

// Runs against the Firestore emulator: `npm run test:rules`.
let env: RulesTestEnvironment;

const ADMIN_UID = 'admin-uid';
const USER_UID = 'user-uid';

const project = (id: string) => ({
  id,
  name: 'Demo',
  description: 'A demo project',
  icon: 'code',
  category: 'web',
  tags: ['java'],
});
const translations = { vi: { a: 'x' }, en: { a: 'y' } };

beforeAll(async () => {
  setLogLevel('silent'); // denied writes are expected here; keep the output readable
  env = await initializeTestEnvironment({
    projectId: 'demo-tuanpc-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins', ADMIN_UID), { createdBy: 'console' });
    await setDoc(doc(db, 'projects', 'seed'), project('seed'));
    await setDoc(doc(db, 'translations', 'main'), translations);
    await setDoc(doc(db, 'constants', 'main'), { CV_URL: '' });
  });
});

const stranger = () => env.unauthenticatedContext().firestore();
const user = () => env.authenticatedContext(USER_UID).firestore();
const admin = () => env.authenticatedContext(ADMIN_UID).firestore();

describe('public read', () => {
  it('lets anyone read projects, translations and constants', async () => {
    for (const db of [stranger(), user(), admin()]) {
      await assertSucceeds(getDoc(doc(db, 'projects', 'seed')));
      await assertSucceeds(getDocs(collection(db, 'projects')));
      await assertSucceeds(getDoc(doc(db, 'translations', 'main')));
      await assertSucceeds(getDoc(doc(db, 'constants', 'main')));
    }
  });
});

describe.each([
  ['a stranger', stranger],
  ['a signed-in non-admin', user],
])('%s', (_name, getDb) => {
  it('cannot write projects', async () => {
    const db = getDb();
    await assertFails(setDoc(doc(db, 'projects', 'p1'), project('p1')));
    await assertFails(updateDoc(doc(db, 'projects', 'seed'), { name: 'Hacked' }));
    await assertFails(deleteDoc(doc(db, 'projects', 'seed')));
  });

  it('cannot write translations', async () => {
    const db = getDb();
    await assertFails(setDoc(doc(db, 'translations', 'main'), translations));
    await assertFails(deleteDoc(doc(db, 'translations', 'main')));
  });

  it('cannot write constants', async () => {
    const db = getDb();
    await assertFails(setDoc(doc(db, 'constants', 'main'), { CV_URL: 'https://evil.example/x.pdf' }));
    await assertFails(deleteDoc(doc(db, 'constants', 'main')));
  });

  it('cannot read or write audit logs, rate limits or unknown collections', async () => {
    const db = getDb();
    await assertFails(getDoc(doc(db, 'audit_logs', 'a1')));
    await assertFails(getDoc(doc(db, 'rate_limits', USER_UID)));
    await assertFails(getDoc(doc(db, 'secrets', 's1')));
    await assertFails(setDoc(doc(db, 'secrets', 's1'), { a: 1 }));
  });

  it('cannot make itself an admin', async () => {
    await assertFails(setDoc(doc(getDb(), 'admins', USER_UID), { x: 1 }));
  });
});

describe('admin', () => {
  it('can create, update and delete projects', async () => {
    const db = admin();
    await assertSucceeds(setDoc(doc(db, 'projects', 'p1'), project('p1')));
    await assertSucceeds(updateDoc(doc(db, 'projects', 'p1'), { name: 'Renamed' }));
    await assertSucceeds(deleteDoc(doc(db, 'projects', 'p1')));
  });

  it('cannot save an invalid project', async () => {
    const db = admin();
    await assertFails(setDoc(doc(db, 'projects', 'p1'), { ...project('p1'), name: '' }));
    await assertFails(setDoc(doc(db, 'projects', 'p1'), project('other-id')));
    await assertFails(setDoc(doc(db, 'projects', 'p1'), { ...project('p1'), link: 'javascript:alert(1)' }));
  });

  it('can write translations and constants (main doc only)', async () => {
    const db = admin();
    await assertSucceeds(setDoc(doc(db, 'translations', 'main'), translations));
    await assertSucceeds(setDoc(doc(db, 'constants', 'main'), { CV_URL: 'https://x.dev/cv.pdf' }));
    await assertFails(setDoc(doc(db, 'translations', 'other'), translations));
    await assertFails(setDoc(doc(db, 'translations', 'main'), { vi: {} }));
    await assertFails(setDoc(doc(db, 'constants', 'other'), { a: 'b' }));
  });

  it('can create an audit log as itself, but not edit or delete it', async () => {
    const db = admin();
    const log = { action: 'login', resourceType: 'auth', timestamp: 1, userId: ADMIN_UID };
    await assertSucceeds(setDoc(doc(db, 'audit_logs', 'l1'), log));
    await assertSucceeds(getDoc(doc(db, 'audit_logs', 'l1')));
    await assertFails(setDoc(doc(db, 'audit_logs', 'l2'), { ...log, userId: USER_UID }));
    await assertFails(updateDoc(doc(db, 'audit_logs', 'l1'), { action: 'x' }));
    await assertFails(deleteDoc(doc(db, 'audit_logs', 'l1')));
  });
});

describe('/admins', () => {
  it('lets a user get only their own doc', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'admins', ADMIN_UID)));
    await assertSucceeds(getDoc(doc(user(), 'admins', USER_UID)));
    await assertFails(getDoc(doc(user(), 'admins', ADMIN_UID)));
    await assertFails(getDoc(doc(admin(), 'admins', USER_UID)));
    await assertFails(getDoc(doc(stranger(), 'admins', ADMIN_UID)));
  });

  it('denies list, even to an admin', async () => {
    await assertFails(getDocs(collection(admin(), 'admins')));
    await assertFails(getDocs(collection(user(), 'admins')));
    await assertFails(getDocs(collection(stranger(), 'admins')));
  });

  it('denies every write, even to an admin', async () => {
    const db = admin();
    await assertFails(setDoc(doc(db, 'admins', 'new-uid'), { a: 1 }));
    await assertFails(updateDoc(doc(db, 'admins', ADMIN_UID), { a: 1 }));
    await assertFails(deleteDoc(doc(db, 'admins', ADMIN_UID)));
  });
});
