import { Route, Routes } from 'react-router-dom';
import AuthLayout from '~alias~/components/auth/AuthLayout';
import ProtectedRoute from '~alias~/components/auth/ProtectedRoute';
import Login from '~alias~/components/auth/Login';
import ConfigProviderWrapper from '~alias~/components/ConfigProviderWrapper';
import ToolLayout from '~alias~/components/layout/ToolLayout';
import NotFound from '~alias~/pages/NotFound';
import AdminShell from './AdminShell';
import { ADMIN_SECTIONS } from './sections';

const guarded = (
  <ConfigProviderWrapper>
    <ProtectedRoute>
      <AdminShell />
    </ProtectedRoute>
  </ConfigProviderWrapper>
);

/**
 * Everything under /admin. Only the paths listed in ADMIN_SECTIONS and the login page exist here;
 * any other /admin/... address is a 404, so there is no sign-up or other hidden page.
 * Auth is loaded only for the pages that need it, never for the 404 page.
 */
export default function AdminApp() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route element={<ToolLayout />}>
          <Route path="login" element={<Login />} />
        </Route>
        {ADMIN_SECTIONS.map(({ id, path }) => (
          <Route key={id} path={path || undefined} index={!path} element={guarded} />
        ))}
      </Route>
      <Route element={<ToolLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
