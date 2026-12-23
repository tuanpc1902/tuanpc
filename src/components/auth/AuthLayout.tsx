import { Outlet } from 'react-router-dom';
import { AuthProvider } from '~alias~/contexts/AuthContext';

/** Only the admin routes need to know who is signed in. */
function AuthLayout() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

export default AuthLayout;
