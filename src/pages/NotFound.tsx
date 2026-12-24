import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import Ghost from '~alias~/components/home/Ghost';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { getTranslation } from '~alias~/lib/translations';

function NotFound() {
  const { language } = useLanguageContext();

  return (
    <div className="status-page">
      <Helmet>
        <title>{`404, ${getTranslation(language, 'pageNotFound')}`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="status-page-ghost">
        <Ghost />
      </div>
      <h1>404</h1>
      <p>{getTranslation(language, 'pageNotFound')}</p>
      <div className="status-page-actions">
        <Link to="/">{getTranslation(language, 'backHome')}</Link>
      </div>
    </div>
  );
}

export default memo(NotFound);
