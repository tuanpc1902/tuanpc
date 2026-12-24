import { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button, Result, Spin, Typography } from 'antd';
import { useAuth } from '~alias~/contexts/AuthContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { useAdminT } from '~alias~/lib/adminStrings';
import { isFirebaseConfigured } from '~alias~/lib/firebase';

interface ProtectedRouteProps {
  children: ReactNode;
}

function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isAdmin, loading, user, logout } = useAuth();
  const { language } = useLanguageContext();
  const location = useLocation();
  const ta = useAdminT();

  // Fail closed: without Firebase there is no way to tell who is an admin
  if (!isFirebaseConfigured()) {
    return (
      <Result
        status="warning"
        title={ta('adminNotConfiguredTitle')}
        subTitle={ta('adminNotConfiguredText')}
        extra={
          <Link to="/">
            <Button type="primary">{ta('adminBackHome')}</Button>
          </Link>
        }
      />
    );
  }

  // Show loading spinner while checking auth state
  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          background: 'var(--bg-primary)',
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  // Signed in, but not listed in the admins collection
  if (!isAdmin) {
    return (
      <Result
        status="403"
        title={language === 'vi' ? 'Không có quyền truy cập' : 'Access denied'}
        subTitle={
          language === 'vi'
            ? 'Tài khoản này không phải quản trị viên.'
            : 'This account is not an administrator.'
        }
        extra={
          <Button type="primary" onClick={() => logout()}>
            {language === 'vi' ? 'Đăng xuất' : 'Logout'}
          </Button>
        }
      >
        <div style={{ textAlign: 'center' }}>
          UID: <Typography.Text copyable>{user?.uid}</Typography.Text>
        </div>
      </Result>
    );
  }

  return <>{children}</>;
}

export default ProtectedRoute;