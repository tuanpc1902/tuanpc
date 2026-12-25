import { describe, expect, it } from 'vitest';
import { CAREER_START, careerStart, experienceText, periodFromDates, type Job } from '~alias~/lib/profile';

// Career starts in April 2022 (month index 3), so April 2022 + N months is "N months" of work.
const at = (year: number, month: number) => new Date(year, month, 15);

describe('experienceText', () => {
  it('shows years and months in Vietnamese', () => {
    expect(experienceText('vi', at(2026, 11))).toBe('4 năm 8 tháng');
  });

  it('shows years and months in English with "and"', () => {
    expect(experienceText('en', at(2026, 11))).toBe('4 years and 8 months');
  });

  it('rolls the month over into a new year', () => {
    // March 2026 = 47 months, April 2026 = 48 months
    expect(experienceText('en', at(2026, 2))).toBe('3 years and 11 months');
    expect(experienceText('en', at(2026, 3))).toBe('4 years');
    expect(experienceText('vi', at(2026, 3))).toBe('4 năm');
    expect(experienceText('vi', at(2026, 2))).toBe('3 năm 11 tháng');
  });

  it('uses singular for exactly one', () => {
    expect(experienceText('en', at(2023, 3))).toBe('1 year');
    expect(experienceText('en', at(2023, 4))).toBe('1 year and 1 month');
    expect(experienceText('en', at(2022, 4))).toBe('1 month');
  });

  it('uses plural for more than one', () => {
    expect(experienceText('en', at(2024, 5))).toBe('2 years and 2 months');
    expect(experienceText('en', at(2022, 5))).toBe('2 months');
  });

  it('shows only months in the first year (Vietnamese)', () => {
    expect(experienceText('vi', at(2022, 8))).toBe('5 tháng');
  });

  it('is empty at the exact start month', () => {
    expect(experienceText('vi', at(2022, 3))).toBe('');
    expect(experienceText('en', at(2022, 3))).toBe('');
  });

  it('uses the injected date, not the clock', () => {
    expect(experienceText('en', at(2030, 3))).toBe('8 years');
  });

  it('reads the real clock when no date is given', () => {
    expect(experienceText('en')).toMatch(/^\d+ years?( and \d+ months?)?$/);
  });
});

const job = (over: Partial<Job> = {}): Job => ({
  id: 'a',
  order: 0,
  company: 'Example Co',
  period: { vi: 'x', en: 'x' },
  role: { vi: 'Dev', en: 'Dev' },
  highlights: [],
  ...over,
});

describe('experience counted from job start months', () => {
  it('uses the fixed career start while no job has a start month', () => {
    expect(careerStart([])).toEqual(CAREER_START);
    expect(careerStart([job()])).toEqual(CAREER_START);
    expect(experienceText('en', at(2026, 11), [job()])).toBe('4 years and 8 months');
  });

  it('counts from the earliest start month among the jobs', () => {
    const jobs = [job({ id: 'b', start: '2024-06' }), job({ id: 'a', start: '2020-01' }), job({ id: 'c' })];
    expect(careerStart(jobs)).toEqual({ year: 2020, month: 0 });
    expect(experienceText('en', at(2026, 0), jobs)).toBe('6 years');
    expect(experienceText('vi', at(2026, 2), jobs)).toBe('6 năm 2 tháng');
  });

  it('lets a later start replace the default', () => {
    expect(experienceText('en', at(2026, 11), [job({ start: '2025-12' })])).toBe('1 year');
  });

  it('ignores malformed months and never goes below zero', () => {
    expect(careerStart([job({ start: '2020-13' }), job({ start: 'abc' })])).toEqual(CAREER_START);
    expect(experienceText('en', at(2026, 0), [job({ start: '2030-01' })])).toBe('');
  });
});

describe('periodFromDates', () => {
  it('builds the text from the months', () => {
    expect(periodFromDates({ start: '2022-03', current: true }, 'vi')).toBe('03/2022 - nay');
    expect(periodFromDates({ start: '2022-03', current: true }, 'en')).toBe('Mar 2022 - present');
    expect(periodFromDates({ start: '2022-03', end: '2024-08' }, 'en')).toBe('Mar 2022 - Aug 2024');
    expect(periodFromDates({ start: '2022-03' }, 'vi')).toBe('03/2022');
  });

  it('is empty without a start month', () => {
    expect(periodFromDates({}, 'vi')).toBe('');
    expect(periodFromDates({ end: '2024-08' }, 'vi')).toBe('');
  });
});
