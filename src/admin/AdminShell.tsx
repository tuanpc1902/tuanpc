import { Suspense, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Button, Drawer, Spin, message } from 'antd';
import {
  BulbOutlined,
  GlobalOutlined,
  LinkOutlined,
  LogoutOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import MetaTags from '~alias~/components/common/MetaTags';
import { useAuth } from '~alias~/contexts/AuthContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { useThemeContext } from '~alias~/contexts/ThemeContext';
import { ADMIN_SECTIONS, GROUP_ORDER, type AdminGroup, type AdminSection } from './sections';
import { useShellT } from './shell.strings';
import './AdminShell.styles.scss';

const sectionUrl = (section: AdminSection) => (section.path ? `/admin/${section.path}` : '/admin');

function currentSection(pathname: string): AdminSection | undefined {
  const rest = pathname.replace(/^\/admin\/?/, '').replace(/\/$/, '');
  return ADMIN_SECTIONS.find((section) => section.path === rest);
}

function Navigation({ activeId, onNavigate }: { activeId?: string; onNavigate?: () => void }) {
  const ts = useShellT();
  const { language } = useLanguageContext();
  const groupLabel: Record<AdminGroup, string> = {
    site: ts('groupSite'),
    data: ts('groupData'),
    legacy: ts('groupLegacy'),
  };

  return (
    <nav className="admin-nav" aria-label={ts('nav')}>
      {GROUP_ORDER.map((group) => {
        const sections = ADMIN_SECTIONS.filter((section) => section.group === group);
        if (!sections.length) return null;
        const links = sections.map((section) => (
          <NavLink
            key={section.id}
            to={sectionUrl(section)}
            end
            className="admin-nav-link"
            onClick={onNavigate}
          >
            <span className="admin-nav-icon" aria-hidden="true">{section.icon}</span>
            {section.title[language]}
          </NavLink>
        ));

        // Old data folds away; it opens by itself when one of its pages is the current one
        if (group === 'legacy') {
          const open = sections.some((section) => section.id === activeId);
          return (
            <details key={group} className="admin-nav-group admin-nav-legacy" open={open || undefined}>
              <summary>{groupLabel[group]}</summary>
              <p className="admin-nav-note">{ts('legacyNote')}</p>
              {links}
            </details>
          );
        }
        return (
          <div key={group} className="admin-nav-group">
            <p className="admin-nav-label">{groupLabel[group]}</p>
            {links}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarFooter() {
  const ts = useShellT();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { toggleLanguage } = useLanguageContext();
  const { toggleTheme } = useThemeContext();

  const handleLogout = async () => {
    try {
      await logout();
      message.success(ts('logoutOk'));
      navigate('/admin/login', { replace: true });
    } catch (error) {
      console.error('Logout error:', error);
      message.error(ts('logoutFailed'));
    }
  };

  return (
    <div className="admin-side-footer">
      <a className="admin-side-link" href="/" target="_blank" rel="noreferrer">
        <LinkOutlined aria-hidden="true" /> {ts('viewSite')}
      </a>
      <div className="admin-side-tools">
        <Button icon={<GlobalOutlined />} onClick={toggleLanguage} size="large">
          {ts('switchLanguage')}
        </Button>
        <Button icon={<BulbOutlined />} onClick={toggleTheme} aria-label={ts('switchTheme')} size="large" />
      </div>
      {user?.email && (
        <p className="admin-side-user">
          <span>{ts('signedInAs')}</span>
          {user.email}
        </p>
      )}
      <Button icon={<LogoutOutlined />} onClick={handleLogout} block size="large">
        {ts('logout')}
      </Button>
    </div>
  );
}

function Brand() {
  const ts = useShellT();
  return (
    <Link to="/admin" className="admin-brand">
      <span className="admin-brand-name">{ts('brand')}</span>
      <span className="admin-brand-sub">{ts('brandSub')}</span>
    </Link>
  );
}

export default function AdminShell() {
  const ts = useShellT();
  const { language } = useLanguageContext();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const section = currentSection(pathname);

  return (
    <>
      <MetaTags title="Admin | tuanpc" description="Admin" />
      <a className="admin-skip" href="#admin-main">{ts('skip')}</a>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <Brand />
          <Navigation activeId={section?.id} />
          <SidebarFooter />
        </aside>

        <div className="admin-body">
          <header className="admin-topbar">
            <Button
              icon={<MenuOutlined />}
              aria-label={ts('openMenu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              size="large"
            />
            <Brand />
          </header>
          <Drawer
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            placement="left"
            width={300}
            title={<Brand />}
            closeIcon={<span aria-label={ts('closeMenu')}>✕</span>}
            className="admin-drawer"
          >
            <Navigation activeId={section?.id} onNavigate={() => setMenuOpen(false)} />
            <SidebarFooter />
          </Drawer>

          <main id="admin-main" className="admin-main" tabIndex={-1}>
            {section && (
              <div className="admin-page-head">
                <h1 className="admin-title">{section.title[language]}</h1>
                <p className="admin-subtitle">{section.description[language]}</p>
              </div>
            )}
            <Suspense fallback={<div className="admin-loading"><Spin size="large" /></div>}>
              {section && <section.Component key={section.id} />}
            </Suspense>
          </main>
        </div>
      </div>
    </>
  );
}
