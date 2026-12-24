import type { translations } from '~alias~/lib/translations';

type TranslationKey = keyof typeof translations.vi;
type Localized = { vi: string; en: string };

export interface SkillGroup {
  titleKey: TranslationKey;
  items: string[];
  /** Shown across the full width, above the other groups */
  main?: boolean;
}

export interface Job {
  /** Stable id, so React keys and edits survive reordering */
  id: string;
  /** Position in the list, 0 is the newest */
  order: number;
  period: Localized;
  role: Localized;
  company: string;
  highlights: Localized[];
}

/**
 * Size limits for jobs entered in the admin panel.
 * firestore.rules enforces the same numbers, so change both together.
 */
export const JOB_LIMITS = {
  maxJobs: 8,
  maxHighlights: 6,
  id: 64,
  company: 120,
  period: 80,
  role: 120,
  highlight: 400,
} as const;

export interface WorkPractice {
  titleKey: TranslationKey;
  textKey: TranslationKey;
  /** Public repositories that show this in practice */
  repos: string[];
}

export const GITHUB_USER = 'tuanpc1902';

export const SKILL_GROUPS: SkillGroup[] = [
  {
    titleKey: 'homeSkillsJava',
    items: ['Java', 'Spring Boot', 'Spring MVC', 'JSP', 'Servlet', 'JPA', 'Hibernate', 'Maven', 'Gradle'],
    main: true,
  },
  { titleKey: 'homeSkillsFrontend', items: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS'] },
  { titleKey: 'homeSkillsOtherBackend', items: ['Node.js', 'Express', 'Laravel'] },
  { titleKey: 'homeSkillsData', items: ['MySQL', 'PostgreSQL', 'SQLite', 'Redis', 'Firebase', 'Supabase'] },
  { titleKey: 'homeSkillsDelivery', items: ['JUnit', 'Vitest', 'Playwright', 'Docker', 'GitHub Actions'] },
];

export const WORK_PRACTICES: WorkPractice[] = [
  { titleKey: 'homeHowTestsTitle', textKey: 'homeHowTestsText', repos: ['spring-test-example', 'tiembanhkimnhu'] },
  { titleKey: 'homeHowJobsTitle', textKey: 'homeHowJobsText', repos: ['user-login-fail-cleanup'] },
  { titleKey: 'homeHowDeployTitle', textKey: 'homeHowDeployText', repos: ['giftcraft'] },
  { titleKey: 'homeHowToolsTitle', textKey: 'homeHowToolsText', repos: ['Dev-Assistan', 'Jira-Assistant', 'slack-reply-thread'] },
];

/** Newest first, following the order set in the admin panel */
export const sortJobs = (jobs: Job[]): Job[] => [...jobs].sort((a, b) => a.order - b.order);

// Fallback used until (or unless) jobs saved in the admin panel (Firestore profile/main) load.
// Newest first. While there are no jobs the homepage hides the experience section and its link.
export const JOBS: Job[] = [];

// Month the career started (4 years 8 months before December 2026). Months count from 0.
const CAREER_START = { year: 2022, month: 3 };

/** Time worked so far, such as "4 năm 8 tháng" or "4 years and 8 months". */
export function experienceText(language: 'vi' | 'en', now = new Date()): string {
  const months = (now.getFullYear() - CAREER_START.year) * 12 + now.getMonth() - CAREER_START.month;
  const years = Math.floor(months / 12);
  const rest = months % 12;

  if (language === 'vi') {
    return [years && `${years} năm`, rest && `${rest} tháng`].filter(Boolean).join(' ');
  }
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return [years && unit(years, 'year'), rest && unit(rest, 'month')].filter(Boolean).join(' and ');
}
