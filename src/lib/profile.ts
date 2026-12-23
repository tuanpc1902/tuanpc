import type { translations } from '~alias~/lib/translations';

type Localized = { vi: string; en: string };

export interface SkillGroup {
  titleKey: keyof typeof translations.vi;
  items: string[];
}

export interface Job {
  period: Localized;
  role: Localized;
  company: string;
  highlights: Localized[];
}

export const SKILL_GROUPS: SkillGroup[] = [
  { titleKey: 'homeSkillsFrontend', items: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS'] },
  { titleKey: 'homeSkillsBackend', items: ['Node.js', 'Express', 'Laravel'] },
  { titleKey: 'homeSkillsData', items: ['PostgreSQL', 'SQLite', 'Redis', 'Firebase', 'Supabase'] },
  { titleKey: 'homeSkillsDelivery', items: ['Vitest', 'Playwright', 'Docker', 'GitHub Actions'] },
];

// Newest first. While this is empty the homepage hides the experience section and its link.
export const JOBS: Job[] = [];
