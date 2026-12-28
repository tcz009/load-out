import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.LOADOUT_TEST_PORT ?? 4173);
const PREBUILT = process.env.PLAYWRIGHT_PREBUILT === '1';
const PREVIEW = `./node_modules/.bin/vite preview --host 127.0.0.1 --port ${PORT} --strictPort`;
const WEB_SERVER_COMMAND = PREBUILT ? PREVIEW : `./node_modules/.bin/vite build && ${PREVIEW}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  // One CI-only retry absorbs known slow-software-renderer timing flakes (tests remain strict; local = 0).
  retries: process.env.CI ? 1 : 0,
  timeout: 150_000,
  expect: { timeout: 8_000 },
  // On CI print each failure as it happens: a job stopped at its time limit
  // would otherwise lose every reason.
  reporter: [[process.env.CI ? 'line' : 'list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: WEB_SERVER_COMMAND,
    url: `http://127.0.0.1:${PORT}/healthz`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  projects: [
    {
      name: 'iphone-chromium',
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
    },
    {
      name: 'iphone-webkit',
      use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
    },
  ],
});
