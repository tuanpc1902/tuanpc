import { memo, useState } from 'react';
import { Tabs, Select, Button, message, Modal } from 'antd';
import { ReloadOutlined, LogoutOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import MetaTags from '~alias~/components/common/MetaTags';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { useAuth } from '~alias~/contexts/AuthContext';
import { getTranslation, translations } from '~alias~/lib/translations';
import ProjectsManager from '~alias~/components/admin/ProjectsManager';
import TranslationsManager from '~alias~/components/admin/TranslationsManager';
import ConstantsManager from '~alias~/components/admin/ConstantsManager';
import StatsManager from '~alias~/components/admin/StatsManager';
import ExperienceManager from '~alias~/components/admin/ExperienceManager';
import { useAdminT } from '~alias~/lib/adminStrings';
import './Admin.styles.scss';

function Admin() {
  const ta = useAdminT();
  const { language } = useLanguageContext();
  const { resetData } = useDataContext();
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('projects');
  const t = (key: keyof typeof translations.vi) => getTranslation(language, key);

  const handleReset = () => {
    Modal.confirm({
      title: t('confirmReset'),
      content: t('confirmResetContent'),
      okText: t('reset'),
      cancelText: t('cancel'),
      okType: 'danger',
      onOk: () => {
        resetData();
        message.success(t('dataResetSuccess'));
      },
    });
  };

  const handleLogout = async () => {
    try {
      await logout();
      message.success(ta('adminLogoutSuccessful'));
      // Navigate will happen automatically when isAuthenticated becomes false
      // But we can navigate immediately for better UX
      navigate('/admin/login', { replace: true });
    } catch (error: unknown) {
      console.error('Logout error:', error);
      const errorMessage = (error instanceof Error && error.message) || ta('adminLogoutFailed');
      message.error(errorMessage);
    }
  };

  const tabItems = [
    {
      key: 'projects',
      label: t('projectsManagement'),
      children: <ProjectsManager />,
    },
    {
      key: 'stats',
      label: ta('adminStatistics'),
      children: <StatsManager />,
    },
    {
      key: 'translations',
      label: t('translationsManagement'),
      children: <TranslationsManager />,
    },
    {
      key: 'constants',
      label: t('constantsManagement'),
      children: <ConstantsManager />,
    },
    {
      key: 'experience',
      label: ta('expTab'),
      children: <ExperienceManager />,
    },
  ];

  return (
    <>
      <MetaTags
        title="Admin Panel | tuanpc"
        description="Quản lý nội dung website"
      />
      <div className="admin-container">
        <div className="admin-header">
          <div className="admin-header-content">
            <div>
              <h1 className="admin-title">{t('adminPanel')}</h1>
              <p className="admin-subtitle">
                {ta('adminManageAndUpdateWebsiteContent')}
              </p>
              {user && (
                <p className="admin-user-info">
                  {ta('adminLoggedInAs')}: {user.email}
                </p>
              )}
            </div>
          </div>
          <div className="admin-actions">
            <Button
              type="default"
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              size="large"
            >
              {ta('adminLogout')}
            </Button>
            <Button
              type="default"
              danger
              icon={<ReloadOutlined />}
              onClick={handleReset}
              size="large"
            >
              {t('resetToDefault')}
            </Button>
          </div>
        </div>
        <div className="admin-content">
          {/* On narrow screens antd's overflow "…" button ends up inside the tablist, which is
              invalid ARIA; there the tab bar is hidden (CSS) and this labelled select switches tabs. */}
          <Select
            className="admin-tab-select"
            aria-label={ta('adminSection')}
            value={activeTab}
            onChange={setActiveTab}
            options={tabItems.map(({ key, label }) => ({ value: key, label }))}
            size="large"
          />
          <Tabs
            className="admin-tabs"
            activeKey={activeTab}
            onChange={setActiveTab}
            items={tabItems}
            size="large"
            aria-label={t('adminPanel')}
          />
        </div>
      </div>
    </>
  );
}

export default memo(Admin);
