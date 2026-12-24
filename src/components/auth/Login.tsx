import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Form, Input, Button, Card, message, Divider } from 'antd';
import { MailOutlined, LockOutlined, GoogleOutlined } from '@ant-design/icons';
import { useAuth } from '~alias~/contexts/AuthContext';
import { useAdminT } from '~alias~/lib/adminStrings';
import './Login.styles.scss';

function Login() {
  const ta = useAdminT();
  const { signIn, signInWithGoogle, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  // Redirect to admin page if already authenticated
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/admin';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate, location.state]);

  const onFinish = async (values: { email: string; password: string }) => {
    try {
      setLoading(true);
      await signIn(values.email, values.password);
      message.success(ta('adminLoginSuccessful'));
      // Redirect will happen automatically via useEffect when isAuthenticated becomes true
    } catch (error: unknown) {
      const errorMessage =
        ta('adminLoginFailedPleaseCheckYour');
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
      message.success(ta('adminLoginSuccessful'));
      // Redirect will happen automatically via useEffect when isAuthenticated becomes true
    } catch (error: unknown) {
      const errorMessage =
        ta('adminGoogleSignInFailed');
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <Card className="login-card">
        <div className="login-header">
          <h1 className="login-title">
            {ta('adminAdminLogin')}
          </h1>
          <p className="login-subtitle">
            {ta('adminPleaseLoginToAccessAdmin')}
          </p>
        </div>

        <Form
          name="login"
          onFinish={onFinish}
          size="large"
          layout="vertical"
        >
          <Form.Item
            name="email"
            rules={[
              { required: true, message: ta('adminPleaseInputYourEmail') },
              { type: 'email', message: ta('adminInvalidEmail') },
            ]}
          >
            <Input
              prefix={<MailOutlined aria-hidden="true" />}
              type="email"
              autoComplete="username"
              aria-label={ta('adminEmail')}
              placeholder={ta('adminEmail')}
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: ta('adminPleaseInputYourPassword') },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined aria-hidden="true" />}
              autoComplete="current-password"
              aria-label={ta('adminPassword')}
              placeholder={ta('adminPassword')}
            />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              {ta('adminLogin')}
            </Button>
          </Form.Item>
        </Form>

        <Divider>{ta('adminOr')}</Divider>

        <Button
          type="default"
          icon={<GoogleOutlined />}
          onClick={handleGoogleSignIn}
          loading={loading}
          block
          size="large"
        >
          {ta('adminSignInWithGoogle')}
        </Button>
      </Card>
    </div>
  );
}

export default Login;