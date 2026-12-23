import { Suspense, memo, useEffect, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider, useLanguageContext } from './contexts/LanguageContext';
import { DataProvider } from './contexts/DataContext';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import dayjs from 'dayjs';

// Lazy load route components for better code splitting
const Home = lazy(() => import('./pages/Home'));
const DemNgayRaQuan = lazy(() => import('./pages/DemNgayRaQuan'));
const Admin = lazy(() => import('./pages/Admin'));
const ToolLayout = lazy(() => import('./components/layout/ToolLayout'));
const AuthLayout = lazy(() => import('./components/auth/AuthLayout'));
const ProtectedRoute = lazy(() => import('./components/auth/ProtectedRoute'));
const Login = lazy(() => import('./components/auth/Login'));
const NotFound = lazy(() => import('./pages/NotFound'));

/**
 * Inner app component that uses language context
 */
const AppContent = memo(function AppContent() {
  const { language } = useLanguageContext();

  useEffect(() => {
    dayjs.locale(language);
  }, [language]);

  return (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route element={<ToolLayout />}>
            <Route path="/demngayraquan" element={<DemNgayRaQuan />} />
            <Route element={<AuthLayout />}>
              <Route path="/admin/login" element={<Login />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <Admin />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
});

/**
 * Main App component with routing and error boundaries
 * Optimized with React.memo and Suspense for better performance
 */
const App = memo(function App() {
  return (
    <HelmetProvider>
      <ThemeProvider>
        <LanguageProvider>
          <DataProvider>
            <AppContent />
          </DataProvider>
        </LanguageProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
});

export default App;
