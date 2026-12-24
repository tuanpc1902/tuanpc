import { GITHUB_USER } from '~alias~/lib/profile';
import type { Translate } from './types';
import './RepoLinks.styles.scss';

/** "Source code: repo, repo" with links to the public repositories */
export default function RepoLinks({ repos, t }: { repos: string[]; t: Translate }) {
  return (
    <p className="home-repos">
      <span>{t('homeSourceCode')}:</span>
      {repos.map((repo) => (
        <a key={repo} href={`https://github.com/${GITHUB_USER}/${repo}`} target="_blank" rel="noreferrer">
          {repo}
        </a>
      ))}
    </p>
  );
}
