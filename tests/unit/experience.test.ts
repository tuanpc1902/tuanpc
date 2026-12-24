import { describe, expect, it } from 'vitest';
import { JOB_LIMITS, sortJobs, type Job } from '../../src/lib/profile';
import { validateJobs } from '../../src/lib/utils/validation';

const job = (over: Partial<Job> = {}): Job => ({
  id: 'a',
  order: 0,
  company: 'Example Co',
  period: { vi: '2022 - nay', en: '2022 - present' },
  role: { vi: 'Lập trình viên', en: 'Developer' },
  highlights: [{ vi: 'Một', en: 'One' }],
  ...over,
});

describe('validateJobs', () => {
  it('accepts an empty list and a normal job', () => {
    expect(validateJobs([]).valid).toBe(true);
    expect(validateJobs([job()]).valid).toBe(true);
  });

  it('allows empty English text but not empty Vietnamese text', () => {
    expect(validateJobs([job({ role: { vi: 'Dev', en: '' } })]).valid).toBe(true);
    expect(validateJobs([job({ role: { vi: '', en: 'Dev' } })]).errors['jobs.0.role.vi']).toBe('required');
  });

  it('reports the path of an over-long field', () => {
    const { valid, errors } = validateJobs([job({ company: 'x'.repeat(JOB_LIMITS.company + 1) })]);
    expect(valid).toBe(false);
    expect(errors['jobs.0.company']).toBe(`max:${JOB_LIMITS.company}`);
  });

  it('limits jobs and highlights', () => {
    const many = Array.from({ length: JOB_LIMITS.maxJobs + 1 }, (_, i) => job({ id: `id${i}`, order: i }));
    expect(validateJobs(many).errors.jobs).toBeDefined();
    const highlights = Array.from({ length: JOB_LIMITS.maxHighlights + 1 }, () => ({ vi: 'a', en: 'b' }));
    expect(validateJobs([job({ highlights })]).errors['jobs.0.highlights']).toBeDefined();
  });

  it('rejects duplicate ids', () => {
    expect(validateJobs([job(), job({ order: 1 })]).errors['jobs.1.id']).toBeDefined();
  });
});

describe('sortJobs', () => {
  it('orders by the order field without changing the input', () => {
    const input = [job({ id: 'b', order: 1 }), job({ id: 'a', order: 0 })];
    expect(sortJobs(input).map((j) => j.id)).toEqual(['a', 'b']);
    expect(input[0].id).toBe('b');
  });
});
