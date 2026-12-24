import type { Translate } from './types';
import './Contact.styles.scss';

interface ContactProps {
  t: Translate;
  email?: string;
  github?: string;
  facebook?: string;
  /** Shown only when a CV is configured */
  hasCv: boolean;
  onOpenCv: () => void;
  onGithubClick: (url: string) => void;
}

export default function Contact({ t, email, github, facebook, hasCv, onOpenCv, onGithubClick }: ContactProps) {
  const hasOther = !!github || !!facebook || hasCv;
  return (
    <section id="contact" className="home-contact" aria-labelledby="contact-title">
      <div className="home-width">
        <h2 id="contact-title">{t('homeContactHeading')}</h2>
        <p className="home-contact-lead">{t('homeContact2Lead')}</p>
        {email && <a className="home-contact-email" href={`mailto:${email}`}>{email}</a>}
        {hasOther && (
          <div className="home-contact-other">
            {github && (
              <a className="home-button" href={github} target="_blank" rel="noreferrer" onClick={() => onGithubClick(github)}>GitHub</a>
            )}
            {facebook && <a href={facebook} target="_blank" rel="noreferrer">Facebook</a>}
            {hasCv && (
              <button type="button" onClick={onOpenCv}>{t('viewCV')}</button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
