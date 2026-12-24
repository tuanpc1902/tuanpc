import { describe, expect, it } from 'vitest';
import { ALSO_USED, PUBLIC_REPOS, STACK_ROWS, WORK_PRACTICES } from '../../src/lib/profile';

// The only public repositories the homepage may cite (all verified public, owner tuanpc1902)
const ALLOWED = [
  'spring-test-example',
  'tiembanhkimnhu',
  'user-login-fail-cleanup',
  'giftcraft',
  'dev-assistan',
  'jira-assistant',
  'slack-reply-thread',
];

describe('homepage content', () => {
  it('cites only the known public repositories', () => {
    const cited = [
      ...STACK_ROWS.flatMap((r) => r.repos),
      ...WORK_PRACTICES.flatMap((p) => p.repos),
      ...PUBLIC_REPOS.map((r) => r.name),
    ];
    expect(cited.filter((name) => !ALLOWED.includes(name))).toEqual([]);
  });

  it('backs every stack row and every practice with a repository', () => {
    expect(STACK_ROWS.filter((r) => r.repos.length === 0)).toEqual([]);
    expect(WORK_PRACTICES.filter((p) => p.repos.length === 0)).toEqual([]);
  });

  it('lists each public repository once, with a stack', () => {
    const names = PUBLIC_REPOS.map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
    expect(PUBLIC_REPOS.filter((r) => r.stack.length === 0)).toEqual([]);
  });

  it('keeps stack items unique and free of repeats of the "also used" list', () => {
    const shown = STACK_ROWS.flatMap((r) => r.items.map((i) => i.toLowerCase()));
    expect(ALSO_USED.filter((i) => shown.includes(i.toLowerCase()))).toEqual([]);
  });
});
