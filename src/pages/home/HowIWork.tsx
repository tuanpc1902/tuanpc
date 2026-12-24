import { GITHUB_USER, PUBLIC_REPOS, WORK_PRACTICES } from '~alias~/lib/profile';
import RepoLinks from './RepoLinks';
import type { Translate } from './types';
import './Section.styles.scss';
import './HowIWork.styles.scss';

export default function HowIWork({ t }: { t: Translate }) {
  return (
    <section id="how-i-work" className="home-section home-width" aria-labelledby="how-title">
      <h2 id="how-title">{t('homeHowIWork')}</h2>
      <div className="home-work">
        <ul className="home-practices">
          {WORK_PRACTICES.map(({ titleKey, textKey, repos }) => (
            <li key={titleKey}>
              <h3>{t(titleKey)}</h3>
              <p>{t(textKey)}</p>
              <RepoLinks repos={repos} t={t} />
            </li>
          ))}
        </ul>

        <h3 className="home-work-repos-title">{t('homeWorkRepos')}</h3>
        <p className="home-work-repos-intro">{t('homeWorkReposIntro')}</p>
        <ul className="home-work-repos">
          {PUBLIC_REPOS.map(({ name, textKey, stack }) => (
            <li key={name}>
              <a
                className="home-work-repo-name"
                href={`https://github.com/${GITHUB_USER}/${name}`}
                target="_blank"
                rel="noreferrer"
              >
                {name}
              </a>
              <p>{t(textKey)}</p>
              <p className="home-work-repo-stack">{stack.join(' · ')}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
