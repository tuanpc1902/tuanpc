import { collection, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '~alias~/lib/firebase';
import type { TrafficEvent } from './stats';

export const MAX_EVENTS = 5000;

/** Events since `since`, newest first. Admin only (firestore.rules); a visitor gets a permission error. */
export async function fetchEvents(since: Date): Promise<{ events: TrafficEvent[]; truncated: boolean }> {
  if (!isFirebaseConfigured()) return { events: [], truncated: false };
  const snap = await getDocs(
    query(
      collection(db, 'analytics_events'),
      where('timestamp', '>=', Timestamp.fromDate(since)),
      orderBy('timestamp', 'desc'),
      limit(MAX_EVENTS)
    )
  );
  const events: TrafficEvent[] = [];
  snap.forEach((doc) => {
    const data = doc.data();
    const at = data.timestamp instanceof Timestamp ? data.timestamp.toDate() : null;
    if (at && typeof data.type === 'string') events.push({ type: data.type, at });
  });
  return { events, truncated: snap.size >= MAX_EVENTS };
}
