import { describe, expect, it } from 'vitest';
import { checkCvFile, formatBytes, hasPdfSignature, MAX_CV_BYTES } from '~alias~/admin/sections/cv/cvFile';

const file = (name: string, type: string, size: number) => ({ name, type, size });

describe('checkCvFile', () => {
  it('accepts a PDF up to 5 MB', () => {
    expect(checkCvFile(file('a.pdf', 'application/pdf', 1000))).toBeNull();
    expect(checkCvFile(file('a.pdf', 'application/pdf', MAX_CV_BYTES))).toBeNull();
  });
  it('accepts a .pdf whose browser type is empty', () => {
    expect(checkCvFile(file('A.PDF', '', 10))).toBeNull();
  });
  it('refuses other types, big and empty files', () => {
    expect(checkCvFile(file('a.png', 'image/png', 10))).toBe('notPdf');
    expect(checkCvFile(file('a.pdf.exe', '', 10))).toBe('notPdf');
    expect(checkCvFile(file('a.pdf', 'application/pdf', MAX_CV_BYTES + 1))).toBe('tooBig');
    expect(checkCvFile(file('a.pdf', 'application/pdf', 0))).toBe('empty');
  });
});

describe('hasPdfSignature', () => {
  it('needs %PDF- at the start', () => {
    expect(hasPdfSignature(new TextEncoder().encode('%PDF-1.7\n'))).toBe(true);
    expect(hasPdfSignature(new TextEncoder().encode('<html>'))).toBe(false);
    expect(hasPdfSignature(new Uint8Array(0))).toBe(false);
  });
});

describe('formatBytes', () => {
  it('prints B, KB and MB', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
