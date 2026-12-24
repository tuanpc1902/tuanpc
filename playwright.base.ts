import { defineConfig, devices } from '@playwright/test';

// Set PW_CHROMIUM_PATH to use a Chromium you already have (offline machines, the cloud sandbox).
// Otherwise run `npx playwright install chromium` once.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export const baseConfig = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    trace: process.env.CI ? 'on-first-retry' : 'off',
    launchOptions: { executablePath },
    ...devices['Desktop Chrome'],
    // The app picks Vietnamese unless the browser is English, so pin it for stable tests.
    locale: 'vi-VN',
  },
});
