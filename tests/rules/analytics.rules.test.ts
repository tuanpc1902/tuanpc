import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, setLogLevel, updateDoc } from 'firebase/firestore';

// Visitors add analytics events; only an admin reads them. Runs against the Firestore emulator.
let env: RulesTestEnvironment;

const ADMIN_UID = 'admin-uid';
const USER_UID = 'user-uid';

beforeAll(async () => {
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: 'demo-tuanpc-rules-analytics',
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
    await setDoc(doc(ctx.firestore(), 'analytics_events', 'seed'), { type: 'cv_open', timestamp: new Date() });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const user = () => env.authenticatedContext(USER_UID).firestore();
const admin = () => env.authenticatedContext(ADMIN_UID).firestore();
const events = (db: ReturnType<typeof anon>) => collection(db, 'analytics_events');
const event = (over: Record<string, unknown> = {}) => ({
  type: 'cv_open',
  timestamp: serverTimestamp(),
  metadata: { source: 'profile' },
  path: '/',
  ...over,
});

describe('analytics_events rules', () => {
  it('a visitor who is not signed in can add each known event', async () => {
    for (const type of ['cv_open', 'cv_download', 'profile_github_click']) {
      await assertSucceeds(addDoc(events(anon()), event({ type })));
    }
  });
  it('an event without metadata or path is fine', async () => {
    await assertSucceeds(addDoc(events(anon()), { type: 'cv_open', timestamp: serverTimestamp() }));
  });
  it('rejects an unknown event type', async () => {
    await assertFails(addDoc(events(anon()), event({ type: 'project_click' })));
    await assertFails(addDoc(events(anon()), event({ type: 'anything' })));
  });
  it('rejects a user agent or any extra field', async () => {
    await assertFails(addDoc(events(anon()), event({ userAgent: 'Mozilla/5.0' })));
    await assertFails(addDoc(events(anon()), event({ ip: '1.2.3.4' })));
  });
  it('rejects a client-made timestamp', async () => {
    await assertFails(addDoc(events(anon()), event({ timestamp: new Date('2020-01-01') })));
  });
  it('rejects unknown or oversized metadata', async () => {
    await assertFails(addDoc(events(anon()), event({ metadata: { email: 'a@b.c' } })));
    await assertFails(addDoc(events(anon()), event({ metadata: { source: 'x'.repeat(51) } })));
    await assertFails(addDoc(events(anon()), event({ metadata: { url: 'x'.repeat(301) } })));
    await assertFails(addDoc(events(anon()), event({ metadata: 'text' })));
  });
  it('rejects a long path', async () => {
    await assertFails(addDoc(events(anon()), event({ path: '/' + 'x'.repeat(100) })));
  });
  it('visitors and signed-in strangers cannot read events', async () => {
    await assertFails(getDocs(events(anon())));
    await assertFails(getDocs(events(user())));
  });
  it('an admin can read events', async () => {
    await assertSucceeds(getDocs(events(admin())));
  });
  it('nobody edits or deletes an event from the client', async () => {
    await assertFails(updateDoc(doc(admin(), 'analytics_events', 'seed'), { type: 'cv_download' }));
    await assertFails(deleteDoc(doc(admin(), 'analytics_events', 'seed')));
    await assertFails(deleteDoc(doc(anon(), 'analytics_events', 'seed')));
  });
});
