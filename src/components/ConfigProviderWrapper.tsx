import { memo, ReactNode, useMemo } from 'react';
import { ConfigProvider, theme as antdTheme } from 'antd';
import viVN from 'antd/locale/vi_VN';
import enUS from 'antd/locale/en_US';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { useThemeContext } from '~alias~/contexts/ThemeContext';

interface ConfigProviderWrapperProps {
  children: ReactNode;
}

// The same ink and violet as the homepage, so admin and login pages look like part of one site
const PALETTE = {
  dark: { colorBgBase: '#15122e', colorBgContainer: '#1e1a3f', colorBgElevated: '#262050', colorTextBase: '#f4f3fa' },
  light: { colorBgBase: '#ffffff', colorBgContainer: '#ffffff', colorBgElevated: '#ffffff', colorTextBase: '#15122e' },
};

function ConfigProviderWrapper({ children }: ConfigProviderWrapperProps) {
  const { language } = useLanguageContext();
  const { theme } = useThemeContext();

  const themeConfig = useMemo(
    () => ({
      algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      token: {
        ...PALETTE[theme],
        colorPrimary: '#5b48c9',
        borderRadius: 10,
        fontFamily: "'Wix Madefor Display Variable', system-ui, sans-serif",
      },
    }),
    [theme]
  );

  return (
    <ConfigProvider locale={language === 'vi' ? viVN : enUS} theme={themeConfig}>
      {children}
    </ConfigProvider>
  );
}

export default memo(ConfigProviderWrapper);
