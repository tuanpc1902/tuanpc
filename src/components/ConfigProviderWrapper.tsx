import { memo, ReactNode, useEffect, useMemo } from 'react';
import { ConfigProvider, theme as antdTheme } from 'antd';
import viVN from 'antd/locale/vi_VN';
import enUS from 'antd/locale/en_US';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { useThemeContext } from '~alias~/contexts/ThemeContext';

interface ConfigProviderWrapperProps {
  children: ReactNode;
}

// The same ink and violet as the homepage, so admin and login pages look like part of one site.
// antd is styled only through these tokens (no CSS overrides), so contrast is decided here.
// Every text colour below is at least 4.5:1 on its surface and every control border at least 3:1.
const PALETTE = {
  dark: {
    colorBgBase: '#15122e',
    colorBgContainer: '#1e1a3f',
    colorBgElevated: '#262050',
    colorTextBase: '#f4f3fa',
    colorTextSecondary: 'rgba(244, 243, 250, 0.78)',
    colorTextTertiary: 'rgba(244, 243, 250, 0.65)',
    colorTextDescription: 'rgba(244, 243, 250, 0.65)',
    colorTextPlaceholder: 'rgba(244, 243, 250, 0.6)',
    colorBorder: '#7a73b0',
    colorBorderSecondary: '#3a3466',
    colorLink: '#b5a9ff',
    colorLinkHover: '#d2caff',
    colorInfo: '#b5a9ff',
    colorSuccess: '#73d13d',
    colorWarning: '#ffc53d',
    colorError: '#ff8f8c',
  },
  light: {
    colorBgBase: '#ffffff',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorTextBase: '#15122e',
    colorTextSecondary: 'rgba(21, 18, 46, 0.78)',
    colorTextTertiary: 'rgba(21, 18, 46, 0.65)',
    colorTextDescription: 'rgba(21, 18, 46, 0.65)',
    colorTextPlaceholder: 'rgba(21, 18, 46, 0.6)',
    colorBorder: '#8c88a6',
    colorBorderSecondary: '#dcd9ee',
    colorLink: '#4a39ad',
    colorLinkHover: '#5b48c9',
    colorInfo: '#4a39ad',
    colorSuccess: '#237804',
    colorWarning: '#ad6800',
    colorError: '#cf1322',
  },
};

function ConfigProviderWrapper({ children }: ConfigProviderWrapperProps) {
  const { language } = useLanguageContext();
  const { theme } = useThemeContext();

  const themeConfig = useMemo(() => {
    const dark = theme === 'dark';
    const colors = PALETTE[theme];
    return {
      algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      token: {
        ...colors,
        colorPrimary: '#5b48c9',
        borderRadius: 10,
        // Comfortable touch targets: antd's default control height is 32px
        controlHeight: 40,
        controlHeightLG: 48,
        fontFamily: "'Wix Madefor Display Variable', system-ui, sans-serif",
        fontSize: 15,
      },
      components: {
        Tabs: {
          itemColor: colors.colorTextSecondary,
          itemHoverColor: colors.colorLink,
          itemSelectedColor: colors.colorLink,
          itemActiveColor: colors.colorLink,
          inkBarColor: colors.colorLink,
          horizontalItemPadding: '12px 16px',
        },
        Table: {
          headerBg: dark ? '#262050' : '#ebe9f6',
          headerColor: colors.colorTextBase,
          rowHoverBg: dark ? '#262050' : '#f4f3fa',
          borderColor: colors.colorBorderSecondary,
        },
        Card: { colorBorderSecondary: colors.colorBorderSecondary },
        Switch: { trackHeight: 28, trackMinWidth: 52, handleSize: 22 },
      },
    };
  }, [theme]);

  // message.success() and Modal.confirm() are static and cannot read the provider, so give them the theme too
  useEffect(() => {
    ConfigProvider.config({ theme: themeConfig });
  }, [themeConfig]);

  return (
    <ConfigProvider locale={language === 'vi' ? viVN : enUS} theme={themeConfig}>
      {children}
    </ConfigProvider>
  );
}

export default memo(ConfigProviderWrapper);
