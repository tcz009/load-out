import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.LOADOUT_TEST_PORT ?? 4173);
const PREBUILT = process.env.PLAYWRIGHT_PREBUILT === '1';
const PREVIEW = `./node_modules/.bin/vite preview --host 127.0.0.1 --port ${PORT} --strictPort`;
const WEB_SERVER_COMMAND = PREBUILT ? PREVIEW : `./node_modules/.bin/vite build && ${PREVIEW}`;

// GitHub's machines have no graphics card. Chromium's own software renderer draws a
// crew job at 2 to 3 pictures a second there; Mesa's, which WebKit already uses on
// the same machines, draws the very same picture at 6. Only on GitHub.
// GitHub's Apple machines do have one: use it, in the full browser (the small headless one draws without it).
const CI_MAC = !!process.env.CI && process.platform === 'darwin';
const CHROMIUM_ARGS = CI_MAC ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : process.env.CI ? ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] : [];

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  // One CI-only retry absorbs known slow-software-renderer timing flakes (tests remain strict; local = 0).
  retries: process.env.CI ? 1 : 0,
  timeout: 150_000,
  // A job that opens in two seconds on a phone can take a busy GitHub machine well over
  // eight. This is only how long a check waits before it gives up, never a speed test.
  expect: { timeout: process.env.CI ? 30_000 : 8_000 },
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
      use: { browserName: 'chromium', ...(CI_MAC ? { channel: 'chromium' } : {}), launchOptions: { args: CHROMIUM_ARGS }, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
    },
    {
      name: 'iphone-webkit',
      use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
    },
  ],
});
