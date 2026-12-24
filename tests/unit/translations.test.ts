import { describe, expect, it } from 'vitest';
import { getTranslation, translations } from '~alias~/lib/translations';
import { PUBLIC_REPOS, STACK_ROWS, WORK_PRACTICES } from '~alias~/lib/profile';

const vi = translations.vi as Record<string, string>;
const en = translations.en as Record<string, string>;

describe('translations', () => {
  it('has every Vietnamese key in English', () => {
    expect(Object.keys(vi).filter((k) => !(k in en))).toEqual([]);
  });

  it('has every English key in Vietnamese', () => {
    expect(Object.keys(en).filter((k) => !(k in vi))).toEqual([]);
  });

  it('has no empty values', () => {
    const empty = [...Object.entries(vi), ...Object.entries(en)].filter(([, v]) => typeof v !== 'string' || !v.trim());
    expect(empty).toEqual([]);
  });

  it('defines every key the profile data refers to', () => {
    const keys = [
      ...STACK_ROWS.map((r) => r.labelKey as string),
      ...PUBLIC_REPOS.map((r) => r.textKey as string),
      ...WORK_PRACTICES.flatMap((p) => [p.titleKey as string, p.textKey as string]),
    ];
    expect(keys.filter((k) => !(k in vi) || !(k in en))).toEqual([]);
  });

  it('keeps the {experience} placeholder in both intros', () => {
    expect(vi.homeJavaIntro).toContain('{experience}');
    expect(en.homeJavaIntro).toContain('{experience}');
  });

  it('getTranslation returns the text of the requested language', () => {
    expect(getTranslation('vi', 'homeSkills')).toBe(vi.homeSkills);
    expect(getTranslation('en', 'homeSkills')).toBe(en.homeSkills);
  });
});
