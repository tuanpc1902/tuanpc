import { describe, expect, it } from 'vitest';
import { experienceText } from '~alias~/lib/profile';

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
