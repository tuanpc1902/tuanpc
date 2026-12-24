import { describe, expect, it } from 'vitest';
import { absoluteUrlOr, withoutRetiredCv } from '~alias~/lib/constants';

const cv = (CV_URL: string, CV_FILE_NAME = 'my-cv.pdf') => ({ CV_URL, CV_FILE_NAME, OTHER: 'kept' });

describe('absoluteUrlOr', () => {
  it('keeps http and https URLs, any letter case', () => {
    expect(absoluteUrlOr('https://github.com/x', 'fb')).toBe('https://github.com/x');
    expect(absoluteUrlOr('http://example.com', 'fb')).toBe('http://example.com');
    expect(absoluteUrlOr('HTTPS://example.com', 'fb')).toBe('HTTPS://example.com');
  });

  it('falls back for relative, schemeless, empty or missing values', () => {
    expect(absoluteUrlOr('/tuanpc1902', 'fb')).toBe('fb');
    expect(absoluteUrlOr('github.com/x', 'fb')).toBe('fb');
    expect(absoluteUrlOr('javascript:alert(1)', 'fb')).toBe('fb');
    expect(absoluteUrlOr('', 'fb')).toBe('fb');
    expect(absoluteUrlOr(undefined, 'fb')).toBe('fb');
  });
});

describe('withoutRetiredCv', () => {
  it('clears the URL of the retired CV files', () => {
    expect(withoutRetiredCv(cv('/cv-tuanpc.pdf')).CV_URL).toBe('');
    expect(withoutRetiredCv(cv('https://site.dev/files/cv-tuanpc.pdf')).CV_URL).toBe('');
    expect(withoutRetiredCv(cv('/tuanpc - VMTD 2026.pdf')).CV_URL).toBe('');
  });

  it('recognises %20 encoded names', () => {
    expect(withoutRetiredCv(cv('/tuanpc%20-%20VMTD%202026.pdf')).CV_URL).toBe('');
  });

  it('ignores query strings and fragments', () => {
    expect(withoutRetiredCv(cv('/cv-tuanpc.pdf?v=3')).CV_URL).toBe('');
    expect(withoutRetiredCv(cv('/tuanpc%20-%20VMTD%202026.pdf?x=1#page=2')).CV_URL).toBe('');
    expect(withoutRetiredCv(cv('/cv-tuanpc.pdf#page=1')).CV_URL).toBe('');
  });

  it('keeps any other CV', () => {
    expect(withoutRetiredCv(cv('/files/cv-2027.pdf')).CV_URL).toBe('/files/cv-2027.pdf');
    expect(withoutRetiredCv(cv('/cv-tuanpc.pdf.bak')).CV_URL).toBe('/cv-tuanpc.pdf.bak');
    expect(withoutRetiredCv(cv('')).CV_URL).toBe('');
  });

  it('replaces the mistaken file name with the default, keeps other names', () => {
    expect(withoutRetiredCv(cv('', 'tuanpc - VMTD 2026.pdf')).CV_FILE_NAME).toBe('cv-tuanpc.pdf');
    expect(withoutRetiredCv(cv('/x.pdf', 'new.pdf')).CV_FILE_NAME).toBe('new.pdf');
  });

  it('keeps other fields and does not mutate the input', () => {
    const input = cv('/cv-tuanpc.pdf');
    const result = withoutRetiredCv(input);
    expect(result.OTHER).toBe('kept');
    expect(input.CV_URL).toBe('/cv-tuanpc.pdf');
  });
});
