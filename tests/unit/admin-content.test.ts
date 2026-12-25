import { describe, expect, it } from 'vitest';
import { translations } from '~alias~/lib/translations';
import { GROUPS, otherKeys, placeholdersOf } from '~alias~/admin/sections/content/catalog';
import { checkEmail, checkHttpsUrl } from '~alias~/admin/sections/profile/validate';

describe('admin content catalogue', () => {
  const keys = GROUPS.flatMap((g) => g.fields.map((f) => f.key as string));

  it('lists only keys that exist, once each', () => {
    expect(keys.filter((k) => !(k in translations.vi) || !(k in translations.en))).toEqual([]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives every field a Vietnamese and an English name', () => {
    const bad = GROUPS.flatMap((g) => g.fields).filter((f) => !f.label.vi.trim() || !f.label.en.trim());
    expect(bad).toEqual([]);
  });

  it('puts every other key in the older-text group', () => {
    const all = Object.keys(translations.vi);
    expect([...keys, ...otherKeys()].sort()).toEqual([...all].sort());
  });

  it('finds the slots in a text', () => {
    expect(placeholdersOf(translations.vi.homeJavaIntro)).toEqual(['experience']);
    expect(placeholdersOf(translations.en.homeWorkReposShow)).toEqual(['n']);
    expect(placeholdersOf('no slot here')).toEqual([]);
  });
});

describe('admin profile validation', () => {
  it('accepts an empty value, which hides the button', () => {
    expect(checkEmail('')).toBeNull();
    expect(checkEmail('   ')).toBeNull();
    expect(checkHttpsUrl('')).toBeNull();
  });

  it('checks the email shape', () => {
    expect(checkEmail('name@example.com')).toBeNull();
    expect(checkEmail('name@mail.example.co.uk')).toBeNull();
    expect(checkEmail('name@example')).toBe('email');
    expect(checkEmail('name example@x.com')).toBe('email');
    expect(checkEmail('@example.com')).toBe('email');
    expect(checkEmail('a'.repeat(1001) + '@x.com')).toBe('long');
  });

  it('requires an https address with a domain', () => {
    expect(checkHttpsUrl('https://github.com/name')).toBeNull();
    expect(checkHttpsUrl('http://github.com/name')).toBe('url');
    expect(checkHttpsUrl('/tuanpc1902')).toBe('url');
    expect(checkHttpsUrl('github.com/name')).toBe('url');
    expect(checkHttpsUrl('https://localhost')).toBe('url');
    expect(checkHttpsUrl('https://git hub.com')).toBe('url');
    expect(checkHttpsUrl('javascript:alert(1)')).toBe('url');
  });
});
