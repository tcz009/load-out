import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/demo',
  timeout: 100000,
  use: { baseURL: process.env.DEMO_URL ?? 'http://127.0.0.1:4229/load-out/' },
  projects: [
    { name: 'Mac Chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'Phone WebKit', use: { ...devices['iPhone 13'], browserName: 'webkit' } },
  ],
});
