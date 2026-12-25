import { describe, expect, it } from 'vitest';
import { compare, countByDay, countByWeek, sumCounts } from '~alias~/admin/sections/traffic/stats';

// Wednesday 15 Jan 2025, local time
const today = new Date(2025, 0, 15, 14, 30);
const at = (day: number, hour = 9) => new Date(2025, 0, day, hour);

describe('countByDay', () => {
  it('returns one bucket per day, oldest first, ending today', () => {
    const days = countByDay([], 7, today);
    expect(days).toHaveLength(7);
    expect(days[0].start).toEqual(new Date(2025, 0, 9));
    expect(days[6].start).toEqual(new Date(2025, 0, 15));
  });
  it('counts each event type on its own local day', () => {
    const days = countByDay(
      [
        { type: 'cv_open', at: at(15, 0) },
        { type: 'cv_open', at: at(15, 23) },
        { type: 'cv_download', at: at(14) },
        { type: 'profile_github_click', at: at(9) },
      ],
      7,
      today
    );
    expect(days[6].counts).toEqual({ cv_open: 2, cv_download: 0, profile_github_click: 0 });
    expect(days[5].counts.cv_download).toBe(1);
    expect(days[0].counts.profile_github_click).toBe(1);
  });
  it('ignores events outside the window and types the site no longer uses', () => {
    const days = countByDay(
      [
        { type: 'cv_open', at: at(8) },
        { type: 'cv_open', at: new Date(2025, 0, 16) },
        { type: 'project_click', at: at(15) },
      ],
      7,
      today
    );
    expect(sumCounts(days)).toEqual({ cv_open: 0, cv_download: 0, profile_github_click: 0 });
  });
});

describe('countByWeek', () => {
  it('groups days into Monday-first weeks and keeps the sums', () => {
    // 7 days ending Wed 15 Jan: Thu 9 .. Sun 12 is one week, Mon 13 .. Wed 15 the next
    const days = countByDay(
      [
        { type: 'cv_open', at: at(10) },
        { type: 'cv_open', at: at(13) },
        { type: 'cv_open', at: at(15) },
      ],
      7,
      today
    );
    const weeks = countByWeek(days);
    expect(weeks).toHaveLength(2);
    expect(weeks[0].counts.cv_open).toBe(1);
    expect(weeks[1].counts.cv_open).toBe(2);
    expect(weeks[0].start).toEqual(new Date(2025, 0, 9));
    expect(weeks[0].end).toEqual(new Date(2025, 0, 12));
    expect(sumCounts(weeks)).toEqual(sumCounts(days));
  });
});

describe('compare', () => {
  it('says nothing when both periods are empty', () => expect(compare(0, 0)).toEqual({ kind: 'none' }));
  it('calls it new when only the current period has data', () => expect(compare(3, 0)).toEqual({ kind: 'new' }));
  it('reports the amount and the percent', () => {
    expect(compare(6, 4)).toEqual({ kind: 'up', by: 2, percent: 50 });
    expect(compare(1, 4)).toEqual({ kind: 'down', by: 3, percent: 75 });
    expect(compare(0, 5)).toEqual({ kind: 'down', by: 5, percent: 100 });
    expect(compare(5, 5)).toEqual({ kind: 'same' });
  });
});
