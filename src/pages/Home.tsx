import { Suspense, lazy, memo, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import MetaTags from '~alias~/components/common/MetaTags';
import Ghost from '~alias~/components/home/Ghost';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { useDataContext } from '~alias~/contexts/DataContext';
import { ENV_VARS, absoluteUrlOr } from '~alias~/lib/constants';
import { GITHUB_USER, JOBS, SKILL_GROUPS, WORK_PRACTICES, experienceText } from '~alias~/lib/profile';
import './Home.styles.scss';

// react-pdf and antd load only when someone opens the CV
const CVModal = lazy(() => import('~alias~/components/common/CVModal'));

const logClick = async (type: 'CV_OPEN' | 'PROFILE_GITHUB_CLICK', metadata: Record<string, string>) => {
  try {
    const { AnalyticsEventType, logAnalyticsEvent } = await import('~alias~/lib/services/analyticsService');
    await logAnalyticsEvent(AnalyticsEventType[type], metadata);
  } catch (error) {
    console.error('Error logging click:', error);
  }
};

function Home() {
  const { language, toggleLanguage } = useLanguageContext();
  const { translations, constants } = useDataContext();
  const [cvOpened, setCvOpened] = useState(false);
  const [cvVisible, setCvVisible] = useState(false);

  const t = useCallback(
    (key: keyof typeof translations.vi) => translations[language]?.[key] || translations.vi[key] || '',
    [translations, language]
  );

  const {
    CONTACT_EMAIL: email,
    CV_URL: cvUrl,
    CV_FILE_NAME: cvFileName,
  } = constants;
  const github = absoluteUrlOr(constants.PROFILE_GITHUB_URL, ENV_VARS.PROFILE_GITHUB_URL);
  const facebook = absoluteUrlOr(constants.PROFILE_FB_URL, ENV_VARS.PROFILE_FB_URL);

  const openCv = () => {
    setCvOpened(true);
    setCvVisible(true);
    logClick('CV_OPEN', { source: 'profile' });
  };

  const origin = window.location.origin;
  const title = `${t('fullName')}, Java Web Developer`;
  const description = t('homeJavaMetaDescription');
  const ogImage = constants.OG_IMAGE_URL || `${origin}/logo.png`;
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Phạm Công Tuấn',
    alternateName: 'tuanpc',
    jobTitle: 'Java Web Developer',
    url: origin,
    sameAs: [github, facebook].filter(Boolean),
  };

  return (
    <div className="home">
      <MetaTags
        title={title}
        description={description}
        canonicalUrl={`${origin}/`}
        ogTitle={title}
        ogDescription={description}
        ogImage={ogImage}
        twitterTitle={title}
        twitterDescription={description}
        twitterImage={ogImage}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(person)}</script>
      </Helmet>

      <a className="home-skip" href="#main">{t('homeSkipLink')}</a>

      <header className="home-header home-width">
        <Link to="/" className="home-brand">tuanpc</Link>
        <nav className="home-nav" aria-label={language === 'vi' ? 'Trang này' : 'This page'}>
          <a href="#skills">{t('homeSkills')}</a>
          <a href="#how-i-work">{t('homeHowIWork')}</a>
          {JOBS.length > 0 && <a href="#experience">{t('homeExperience')}</a>}
          <a href="#contact">{t('homeContact')}</a>
        </nav>
        <button type="button" className="home-language" onClick={toggleLanguage} lang={language === 'vi' ? 'en' : 'vi'}>
          {language === 'vi' ? 'English' : 'Tiếng Việt'}
        </button>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="home-hero home-width">
          <div className="home-hero-text">
            <h1>{t('homeJavaHeadline')}</h1>
            <p>{t('homeJavaIntro').replace('{experience}', experienceText(language))}</p>
            <div className="home-actions">
              <a className="home-button home-button-main" href="#contact">{t('homeContact')}</a>
              {cvUrl ? (
                <button type="button" className="home-button" onClick={openCv}>{t('viewCV')}</button>
              ) : (
                <a className="home-button" href="#skills">{t('homeSeeSkills')}</a>
              )}
            </div>
          </div>
          <div className="home-ghost"><Ghost /></div>
        </section>

        <section id="skills" className="home-section home-width" aria-labelledby="skills-title">
          <h2 id="skills-title">{t('homeSkills')}</h2>
          <ul className="home-skills">
            {SKILL_GROUPS.map(({ titleKey, items, main }) => (
              <li key={titleKey} className={main ? 'home-skills-main' : undefined}>
                <h3>{t(titleKey)}</h3>
                <p>{items.join(', ')}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-i-work" className="home-section home-width" aria-labelledby="how-title">
          <h2 id="how-title">{t('homeHowIWork')}</h2>
          <ul className="home-practices">
            {WORK_PRACTICES.map(({ titleKey, textKey, repos }) => (
              <li key={titleKey}>
                <h3>{t(titleKey)}</h3>
                <p>{t(textKey)}</p>
                <p className="home-repos">
                  <span>{t('homeSourceCode')}:</span>
                  {repos.map((repo) => (
                    <a key={repo} href={`https://github.com/${GITHUB_USER}/${repo}`} target="_blank" rel="noreferrer">
                      {repo}
                    </a>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {JOBS.length > 0 && (
          <section id="experience" className="home-section home-width" aria-labelledby="experience-title">
            <h2 id="experience-title">{t('homeExperience')}</h2>
            <ol className="home-jobs">
              {JOBS.map((job) => (
                <li key={`${job.company}-${job.period.vi}`}>
                  <p className="home-job-period">{job.period[language]}</p>
                  <div>
                    <h3>{job.role[language]}, {job.company}</h3>
                    <ul>
                      {job.highlights.map((highlight) => (
                        <li key={highlight.vi}>{highlight[language]}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section id="contact" className="home-contact" aria-labelledby="contact-title">
          <div className="home-width">
            <h2 id="contact-title">{t('homeContactHeading')}</h2>
            <div className="home-actions">
              {email && <a className="home-button home-button-main" href={`mailto:${email}`}>{email}</a>}
              {github && (
                <a
                  className="home-button"
                  href={github}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => logClick('PROFILE_GITHUB_CLICK', { url: github })}
                >
                  GitHub
                </a>
              )}
              {facebook && <a className="home-button" href={facebook} target="_blank" rel="noreferrer">Facebook</a>}
            </div>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-width">
          <span>© {new Date().getFullYear()} tuanpc</span>
        </div>
      </footer>

      {cvUrl && cvOpened && (
        <Suspense fallback={null}>
          <CVModal visible={cvVisible} onClose={() => setCvVisible(false)} cvUrl={cvUrl} cvFileName={cvFileName} />
        </Suspense>
      )}
    </div>
  );
}

export default memo(Home);
