import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 240_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: false,
    launchOptions: { slowMo: 1100 },
    video: 'on',
    viewport: { width: 1360, height: 900 },
  },
});
