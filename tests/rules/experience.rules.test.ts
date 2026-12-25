import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, setLogLevel, writeBatch } from 'firebase/firestore';

// Work experience rules (experience/job-0 ... job-7). Runs against the Firestore emulator: `npm run test:rules`.
let env: RulesTestEnvironment;

const ADMIN_UID = 'admin-uid';
const USER_UID = 'user-uid';

beforeAll(async () => {
  setLogLevel('silent'); // denied writes are expected here
  env = await initializeTestEnvironment({
    projectId: 'demo-tuanpc-rules-experience',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins', ADMIN_UID), { createdBy: 'console' });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const user = () => env.authenticatedContext(USER_UID).firestore();
const admin = () => env.authenticatedContext(ADMIN_UID).firestore();

type Text = { vi: string; en: string };
const loc = (vi: string, en = ''): Text => ({ vi, en });
const job = (over: Record<string, unknown> = {}) => ({
  id: 'job-1',
  order: 0,
  company: 'Example Co',
  period: loc('2022 - nay', '2022 - present'),
  role: loc('Lập trình viên', 'Developer'),
  highlights: [loc('Một', 'One')],
  ...over,
});
const ref = (db: ReturnType<typeof admin>, id = 'job-0') => doc(db, 'experience', id);
const s = (n: number) => 'x'.repeat(n);

describe('experience rules', () => {
  it('anyone can read an experience doc', async () => { await assertSucceeds(getDoc(ref(anon()))); });
  it('admin can write a valid job', async () => { await assertSucceeds(setDoc(ref(admin()), job())); });
  it('admin can write all 8 slots in one batch', async () => {
    const db = admin();
    const b = writeBatch(db);
    for (let i = 0; i < 8; i++) b.set(ref(db, `job-${i}`), job({ id: `id-${i}`, order: i }));
    await assertSucceeds(b.commit());
  });
  it('admin can write an empty English field', async () => {
    await assertSucceeds(setDoc(ref(admin()), job({ period: loc('2022', ''), highlights: [loc('Chỉ tiếng Việt', '')] })));
  });
  it('admin can write a job with no highlights', async () => { await assertSucceeds(setDoc(ref(admin()), job({ highlights: [] }))); });
  it('admin can write the maximum size (6 highlights, max lengths)', async () => {
    await assertSucceeds(setDoc(ref(admin()), job({
      id: s(64), order: 7, company: s(120), period: loc(s(80), s(80)), role: loc(s(120), s(120)),
      highlights: Array.from({ length: 6 }, () => loc(s(400), s(400))),
    })));
  });
  it('admin can write jobs with dates: start only, a range, a current job', async () => {
    await assertSucceeds(setDoc(ref(admin(), 'job-0'), job({ start: '2022-03' })));
    await assertSucceeds(setDoc(ref(admin(), 'job-1'), job({ start: '2022-03', end: '2024-08' })));
    await assertSucceeds(setDoc(ref(admin(), 'job-2'), job({ start: '2022-03', end: '2022-03' })));
    await assertSucceeds(setDoc(ref(admin(), 'job-3'), job({ start: '2022-03', current: true })));
    await assertSucceeds(setDoc(ref(admin(), 'job-4'), job({ start: '2022-03', current: false, end: '2023-01' })));
  });
  it('a job saved before the date fields existed can still be read and rewritten', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(ref(ctx.firestore()), job()); });
    await assertSucceeds(getDoc(ref(anon())));
    await assertSucceeds(setDoc(ref(admin()), job({ company: 'Renamed' })));
  });
  it('admin can delete a slot', async () => { await assertSucceeds(deleteDoc(ref(admin()))); });
  it('admin batch with sets and deletes (as the editor saves)', async () => {
    const db = admin();
    const b = writeBatch(db);
    b.set(ref(db, 'job-0'), job());
    for (let i = 1; i < 8; i++) b.delete(ref(db, `job-${i}`));
    await assertSucceeds(b.commit());
  });

  it('stranger (signed in, not admin) cannot write', async () => { await assertFails(setDoc(ref(user()), job())); });
  it('anonymous cannot write', async () => { await assertFails(setDoc(ref(anon()), job())); });
  it('stranger cannot delete', async () => { await assertFails(deleteDoc(ref(user()))); });
  it('anonymous cannot delete', async () => { await assertFails(deleteDoc(ref(anon()))); });
  it('admin cannot write slot 8 (max 8 jobs)', async () => { await assertFails(setDoc(ref(admin(), 'job-8'), job())); });
  it('admin cannot write an arbitrary doc id', async () => { await assertFails(setDoc(ref(admin(), 'main'), job())); });
  it('admin cannot write a job-like id with a suffix', async () => { await assertFails(setDoc(ref(admin(), 'job-01'), job())); });

  const bad: Record<string, unknown> = {
    '7 highlights': job({ highlights: Array.from({ length: 7 }, () => loc('a')) }),
    'company 121 chars': job({ company: s(121) }),
    'empty company': job({ company: '' }),
    'period 81 chars': job({ period: loc(s(81)) }),
    'role 121 chars': job({ role: loc(s(121)) }),
    'id 65 chars': job({ id: s(65) }),
    'empty id': job({ id: '' }),
    'highlight 401 chars': job({ highlights: [loc(s(401))] }),
    'highlight en 401 chars': job({ highlights: [loc('a', s(401))] }),
    'empty vi highlight': job({ highlights: [loc('')] }),
    'empty vi period': job({ period: loc('', 'x') }),
    'unknown job field': job({ salary: 1 }),
    'unknown localized field': job({ role: { vi: 'a', en: 'b', fr: 'c' } }),
    'localized missing en': job({ role: { vi: 'a' } }),
    'missing role': { ...job(), role: undefined },
    'highlights not a list': job({ highlights: 'nope' }),
    'highlight not a map': job({ highlights: ['nope'] }),
    'company not a string': job({ company: 5 }),
    'order negative': job({ order: -1 }),
    'order 8': job({ order: 8 }),
    'order a string': job({ order: '0' }),
    'start not YYYY-MM': job({ start: '03/2022' }),
    'start month 13': job({ start: '2022-13' }),
    'start month 00': job({ start: '2022-00' }),
    'start a number': job({ start: 202203 }),
    'end before start': job({ start: '2024-05', end: '2024-04' }),
    'end without start': job({ end: '2024-04' }),
    'end not YYYY-MM': job({ start: '2022-03', end: 'now' }),
    'current with an end': job({ start: '2022-03', end: '2024-01', current: true }),
    'current not a bool': job({ start: '2022-03', current: 'yes' }),
    'unknown date field': job({ start: '2022-03', since: '2022-03' }),
    'empty doc': {},
    'malformed 6th highlight': job({ highlights: [...Array.from({ length: 5 }, () => loc('a')), { vi: 1, en: '' }] }),
  };
  describe('malformed jobs', () => {
    for (const [name, data] of Object.entries(bad)) {
      it(`admin write rejected: ${name}`, async () => {
        await assertFails(setDoc(ref(admin()), JSON.parse(JSON.stringify(data))));
      });
    }
  });

  it('admin update rejected when it makes a stored job malformed', async () => {
    await assertSucceeds(setDoc(ref(admin()), job()));
    await assertFails(setDoc(ref(admin()), job({ company: s(500) })));
  });

});
