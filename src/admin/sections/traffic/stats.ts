// Pure counting for the Traffic section: events in, per-day and per-week numbers out.
// Days are the viewer's local days. No event carries anything about the visitor.

export const METRICS = ['cv_open', 'cv_download', 'profile_github_click'] as const;
export type Metric = (typeof METRICS)[number];
export type Counts = Record<Metric, number>;

export interface TrafficEvent {
  type: string;
  at: Date;
}

export interface Bucket {
  /** First day of the bucket (local midnight) */
  start: Date;
  /** Last day of the bucket (local midnight) */
  end: Date;
  counts: Counts;
}

export const emptyCounts = (): Counts => ({ cv_open: 0, cv_download: 0, profile_github_click: 0 });
const isMetric = (type: string): type is Metric => (METRICS as readonly string[]).includes(type);

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** `days` consecutive local days ending on `today` (inclusive), oldest first, each with its counts. */
export function countByDay(events: TrafficEvent[], days: number, today: Date): Bucket[] {
  const first = addDays(startOfDay(today), -(days - 1));
  const out: Bucket[] = Array.from({ length: days }, (_, i) => {
    const day = addDays(first, i);
    return { start: day, end: day, counts: emptyCounts() };
  });
  const index = new Map(out.map((b, i) => [dayKey(b.start), i]));
  for (const event of events) {
    if (!isMetric(event.type)) continue;
    const i = index.get(dayKey(event.at));
    if (i !== undefined) out[i].counts[event.type] += 1;
  }
  return out;
}

export function sumCounts(buckets: Bucket[]): Counts {
  const total = emptyCounts();
  for (const b of buckets) for (const m of METRICS) total[m] += b.counts[m];
  return total;
}

const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

/** Groups days into weeks that start on Monday. The first and last week may be partial. */
export function countByWeek(days: Bucket[]): Bucket[] {
  const weeks = new Map<string, Bucket>();
  for (const day of days) {
    const monday = mondayOf(day.start);
    const key = dayKey(monday);
    const week = weeks.get(key) ?? { start: day.start, end: day.end, counts: emptyCounts() };
    week.end = day.end;
    for (const m of METRICS) week.counts[m] += day.counts[m];
    weeks.set(key, week);
  }
  return [...weeks.values()];
}

export type Change = { kind: 'none' } | { kind: 'new' } | { kind: 'same' } | { kind: 'up' | 'down'; by: number; percent: number };

/** How the current period compares with the one before it. `none`: no data in either period. */
export function compare(current: number, previous: number): Change {
  if (current === 0 && previous === 0) return { kind: 'none' };
  if (previous === 0) return { kind: 'new' };
  if (current === previous) return { kind: 'same' };
  const by = Math.abs(current - previous);
  return { kind: current > previous ? 'up' : 'down', by, percent: Math.round((by / previous) * 100) };
}
