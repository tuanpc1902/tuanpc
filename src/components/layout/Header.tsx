import { memo } from 'react';
import { Link } from 'react-router-dom';
import { SunIcon, MoonIcon } from '~alias~/components/icons/icons';
import { useThemeContext } from '~alias~/contexts/ThemeContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { getTranslation } from '~alias~/lib/translations';
import './Header.styles.scss';

function Header() {
  const { theme, toggleTheme } = useThemeContext();
  const { language, toggleLanguage } = useLanguageContext();
  const themeLabel = getTranslation(language, theme === 'dark' ? 'lightMode' : 'darkMode');

  return (
    <header className="app-header">
      <Link to="/" className="app-header-brand">
        tuanpc
      </Link>
      <div className="app-header-actions">
        <button type="button" className="app-header-text" onClick={toggleLanguage} lang={language === 'vi' ? 'en' : 'vi'}>
          {language === 'vi' ? 'English' : 'Tiếng Việt'}
        </button>
        <button type="button" className="app-header-icon" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
          <span aria-hidden="true">{theme === 'dark' ? <SunIcon /> : <MoonIcon />}</span>
        </button>
      </div>
    </header>
  );
}

export default memo(Header);
