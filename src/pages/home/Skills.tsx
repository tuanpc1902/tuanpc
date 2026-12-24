import { ALSO_USED, JAVA_STACK, STACK_ROWS } from '~alias~/lib/profile';
import RepoLinks from './RepoLinks';
import type { Translate } from './types';
import './Section.styles.scss';
import './Skills.styles.scss';

export default function Skills({ t }: { t: Translate }) {
  return (
    <section id="skills" className="home-section home-width" aria-labelledby="skills-title">
      <h2 id="skills-title">{t('homeSkills')}</h2>
      <div className="home-skills">
        <p className="home-skills-java">{JAVA_STACK.join(', ')}</p>

        <h3 className="home-skills-proof">{t('homeSkills2ProofTitle')}</h3>
        <p className="home-skills-intro">{t('homeSkills2ProofIntro')}</p>
        <ul className="home-stack">
          {STACK_ROWS.map(({ labelKey, items, repos }) => (
            <li key={labelKey}>
              <h4>{t(labelKey)}</h4>
              <p className="home-stack-items">{items.join(' · ')}</p>
              <RepoLinks repos={repos} t={t} />
            </li>
          ))}
        </ul>

        <p className="home-skills-also">
          <span>{t('homeSkills2AlsoTitle')}:</span> {ALSO_USED.join(', ')}
        </p>
      </div>
    </section>
  );
}
