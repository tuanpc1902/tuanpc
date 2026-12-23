import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { getTranslation } from '~alias~/lib/translations';
import './Footer.styles.scss';

function Footer() {
  const { language } = useLanguageContext();

  return (
    <footer className="app-footer">
      <span>© {new Date().getFullYear()} tuanpc</span>
      <Link to="/">{getTranslation(language, 'backHome')}</Link>
    </footer>
  );
}

export default memo(Footer);
