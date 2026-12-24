import { defineConfig } from '@playwright/test';
import { baseConfig } from './playwright.base';

// Admin tests run against a build pointed at the local Firebase emulators. Start them first, or
// let `npm run test:e2e:admin` do it. The project id and fake key never touch real Firebase.
const PORT = 4174;

export default defineConfig({
  ...baseConfig,
  testMatch: ['admin.spec.ts', 'admin-shell.spec.ts', 'admin-cv.spec.ts', 'admin-traffic.spec.ts'],
  fullyParallel: false,
  workers: 1,
  use: { ...baseConfig.use, baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: `npx vite build --outDir dist-e2e-admin --emptyOutDir && npx vite preview --outDir dist-e2e-admin --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      VITE_FIREBASE_API_KEY: 'fake-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'localhost',
      VITE_FIREBASE_PROJECT_ID: 'demo-tuanpc-e2e',
      VITE_FIREBASE_STORAGE_BUCKET: 'demo-tuanpc-e2e.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '',
      VITE_FIREBASE_APP_ID: '',
      VITE_FIREBASE_EMULATOR: 'true',
    },
  },
});
