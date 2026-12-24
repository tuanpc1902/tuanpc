import type { Job } from '~alias~/lib/profile';
import type { Translate } from './types';
import './Section.styles.scss';
import './Experience.styles.scss';

/**
 * Text for the current language. English falls back to Vietnamese only when it is empty,
 * and the fallback is marked lang="vi" so screen readers and translators know.
 */
function pickText(text: { vi: string; en: string }, language: 'vi' | 'en') {
  if (language === 'en' && !text.en.trim()) return { text: text.vi, lang: 'vi' as const };
  return { text: text[language], lang: undefined };
}

interface ExperienceProps {
  jobs: Job[];
  language: 'vi' | 'en';
  t: Translate;
}

/** Hidden by the caller while there are no jobs */
export default function Experience({ jobs, language, t }: ExperienceProps) {
  return (
    <section id="experience" className="home-section home-width" aria-labelledby="experience-title">
      <h2 id="experience-title">{t('homeExperience')}</h2>
      <ol className="home-jobs">
        {jobs.map((job) => {
          const period = pickText(job.period, language);
          const role = pickText(job.role, language);
          return (
            <li key={job.id}>
              <p className="home-job-period" lang={period.lang}>{period.text}</p>
              <div className="home-job-body">
                <h3 lang={role.lang}>{role.text}</h3>
                <p className="home-job-company">{job.company}</p>
                {job.highlights.length > 0 && (
                  <ul>
                    {job.highlights.map((highlight, index) => {
                      const item = pickText(highlight, language);
                      return <li key={index} lang={item.lang}>{item.text}</li>;
                    })}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
