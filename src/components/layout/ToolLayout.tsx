import { Outlet } from 'react-router-dom';
import ConfigProviderWrapper from '../ConfigProviderWrapper';
import AppLayout from './AppLayout';

/** Header, footer and antd setup for every page except the homepage, which stays free of antd. */
function ToolLayout() {
  return (
    <ConfigProviderWrapper>
      <AppLayout>
        <Outlet />
      </AppLayout>
    </ConfigProviderWrapper>
  );
}

export default ToolLayout;
