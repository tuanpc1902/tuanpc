import type { translations } from '~alias~/lib/translations';

type TranslationKey = keyof typeof translations.vi;
type Localized = { vi: string; en: string };

export interface StackRow {
  labelKey: TranslationKey;
  items: string[];
  /** Public repositories whose code uses these items */
  repos: string[];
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
  /** First month at this job, "YYYY-MM". Jobs saved before this field existed have none. */
  start?: string;
  /** Last month at this job, "YYYY-MM". Left out while the job is current. */
  end?: string;
  /** Still working here. Then `end` is left out. */
  current?: boolean;
}

/** A month as "YYYY-MM" (month 01 to 12). The same pattern is in firestore.rules. */
export const MONTH_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])$/;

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

export interface PublicRepo {
  name: string;
  textKey: TranslationKey;
  /** Only technology that is really in the repository (checked against its package.json / pom.xml) */
  stack: string[];
}

export const GITHUB_USER = 'tuanpc1902';

/** Shown large above the evidence rows */
export const JAVA_STACK = ['Java', 'Spring Boot', 'Spring MVC', 'Maven'];

/**
 * What the public repositories show. Versions come from their pom.xml / package.json / composer.json.
 * Keep every row backed by at least one repository; things without one go in ALSO_USED.
 */
export const STACK_ROWS: StackRow[] = [
  {
    labelKey: 'homeSkills2RowSpring',
    items: ['Java 17', 'Spring Boot 3.4, 4.1', 'Spring MVC', 'JdbcTemplate', 'MySQL stored procedures', 'Maven'],
    repos: ['spring-test-example', 'user-login-fail-cleanup'],
  },
  {
    labelKey: 'homeSkills2RowJobs',
    items: ['@Scheduled', 'ShedLock', 'Flyway', 'MySQL 8'],
    repos: ['user-login-fail-cleanup'],
  },
  {
    labelKey: 'homeSkills2RowTests',
    items: ['JUnit 5', 'Mockito', 'MockMvc', 'Testcontainers', 'Vitest', 'Playwright'],
    repos: ['spring-test-example', 'user-login-fail-cleanup', 'tiembanhkimnhu'],
  },
  {
    labelKey: 'homeSkills2RowWeb',
    items: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'Drizzle ORM', 'SQLite'],
    repos: ['tiembanhkimnhu', 'jira-assistant'],
  },
  {
    labelKey: 'homeSkills2RowPhp',
    items: ['Laravel 13', 'PostgreSQL', 'Redis', 'Meilisearch', 'Docker Compose', 'GitHub Actions'],
    repos: ['giftcraft'],
  },
];

/** Part of the owner's stack, but not visible in the public repositories above */
export const ALSO_USED = ['JSP', 'Servlet', 'JPA', 'Hibernate', 'Gradle', 'Express', 'Firebase', 'Supabase'];

export const WORK_PRACTICES: WorkPractice[] = [
  { titleKey: 'homeWorkTestsTitle', textKey: 'homeWorkTestsText', repos: ['spring-test-example', 'tiembanhkimnhu'] },
  { titleKey: 'homeWorkJobsTitle', textKey: 'homeWorkJobsText', repos: ['user-login-fail-cleanup'] },
  { titleKey: 'homeWorkDeployTitle', textKey: 'homeWorkDeployText', repos: ['giftcraft', 'tiembanhkimnhu'] },
  { titleKey: 'homeWorkToolsTitle', textKey: 'homeWorkToolsText', repos: ['dev-assistan', 'jira-assistant', 'slack-reply-thread'] },
];

export const PUBLIC_REPOS: PublicRepo[] = [
  { name: 'spring-test-example', textKey: 'homeWorkRepoSpringTest', stack: ['Java 17', 'Spring Boot 3.4', 'JdbcTemplate', 'H2', 'JUnit 5', 'Mockito'] },
  { name: 'user-login-fail-cleanup', textKey: 'homeWorkRepoCleanup', stack: ['Java 17', 'Spring Boot 4.1', 'MySQL 8', 'Flyway', 'ShedLock', 'Testcontainers'] },
  { name: 'tiembanhkimnhu', textKey: 'homeWorkRepoBakery', stack: ['Next.js 16', 'React 19', 'TypeScript', 'SQLite', 'Drizzle ORM', 'Vitest', 'Playwright'] },
  { name: 'giftcraft', textKey: 'homeWorkRepoGift', stack: ['Laravel 13', 'Next.js 16', 'PostgreSQL', 'Redis', 'Meilisearch', 'Docker'] },
  { name: 'jira-assistant', textKey: 'homeWorkRepoJira', stack: ['React 19', 'TypeScript', 'Vite', 'Node.js'] },
  { name: 'dev-assistan', textKey: 'homeWorkRepoDev', stack: ['JavaScript', 'Chrome extension', 'Jira Cloud'] },
  { name: 'slack-reply-thread', textKey: 'homeWorkRepoSlack', stack: ['Next.js 15', 'React 19', 'Tailwind CSS 4', 'Slack API'] },
];

/** Newest first, following the order set in the admin panel */
export const sortJobs = (jobs: Job[]): Job[] => [...jobs].sort((a, b) => a.order - b.order);

// Fallback used until (or unless) jobs saved in the admin panel (Firestore profile/main) load.
// Newest first. While there are no jobs the homepage hides the experience section and its link.
export const JOBS: Job[] = [];

// Month the career started (4 years 8 months before December 2026). Months count from 0.
// Used only while no saved job has a start month.
export const CAREER_START = { year: 2022, month: 3 };

/** "2022-03" to { year: 2022, month: 2 } (month counts from 0), or null when it is not a month. */
export function parseMonth(value: string | undefined): { year: number; month: number } | null {
  if (!value || !MONTH_PATTERN.test(value)) return null;
  return { year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)) - 1 };
}

/** The earliest start month among jobs, or the fixed CAREER_START when no job has one. */
export function careerStart(jobs: Job[] = []): { year: number; month: number } {
  const starts = jobs
    .map((job) => parseMonth(job.start))
    .filter((m): m is { year: number; month: number } => m !== null)
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
  return starts[0] ?? CAREER_START;
}

/** "03/2022" for "2022-03". */
const monthLabel = (value: string, language: 'vi' | 'en'): string => {
  const m = parseMonth(value);
  if (!m) return '';
  if (language === 'vi') return `${String(m.month + 1).padStart(2, '0')}/${m.year}`;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[m.month]} ${m.year}`;
};

/** Period text built from the dates, such as "03/2022 - nay" or "Mar 2022 - Aug 2024". Empty without a start month. */
export function periodFromDates(job: Pick<Job, 'start' | 'end' | 'current'>, language: 'vi' | 'en'): string {
  if (!parseMonth(job.start)) return '';
  const from = monthLabel(job.start as string, language);
  if (job.current) return `${from} - ${language === 'vi' ? 'nay' : 'present'}`;
  const to = job.end ? monthLabel(job.end, language) : '';
  return to ? `${from} - ${to}` : from;
}

/**
 * Time worked so far, such as "4 năm 8 tháng" or "4 years and 8 months".
 * Counts from the earliest start month among `jobs`; with no dated job it counts from CAREER_START.
 */
export function experienceText(language: 'vi' | 'en', now = new Date(), jobs: Job[] = []): string {
  const start = careerStart(jobs);
  const months = Math.max(0, (now.getFullYear() - start.year) * 12 + now.getMonth() - start.month);
  const years = Math.floor(months / 12);
  const rest = months % 12;

  if (language === 'vi') {
    return [years && `${years} năm`, rest && `${rest} tháng`].filter(Boolean).join(' ');
  }
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return [years && unit(years, 'year'), rest && unit(rest, 'month')].filter(Boolean).join(' and ');
}
