import { defineConfig, devices } from '@playwright/test';
import { baseConfig } from './playwright.base';

// Homepage tests run against `vite preview` of a real production build with Firebase left
// unconfigured (empty VITE_FIREBASE_* values override anything in .env).
const PORT = 4173;

export default defineConfig({
  ...baseConfig,
  testMatch: ['home.spec.ts'],
  use: { ...baseConfig.use, baseURL: `http://127.0.0.1:${PORT}` },
  projects: [
    { name: 'desktop' },
    // Phone emulation (touch, small screen). Runs only the tests whose title ends in @mobile.
    {
      name: 'mobile',
      grep: /@mobile/,
      use: { ...devices['Pixel 5'], locale: 'vi-VN', launchOptions: baseConfig.use?.launchOptions },
    },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_STORAGE_BUCKET: '',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '',
      VITE_FIREBASE_APP_ID: '',
      VITE_FIREBASE_EMULATOR: '',
    },
  },
});
