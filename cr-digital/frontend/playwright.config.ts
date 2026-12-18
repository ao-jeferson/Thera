import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: false,
    launchOptions: { slowMo: 350 },
    video: 'on',
    viewport: { width: 1360, height: 900 },
  },
});
