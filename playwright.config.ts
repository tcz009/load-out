import { defineConfig } from '@playwright/test';

const NATIVE = process.env.PLAYWRIGHT_NATIVE === '1';
const PORT = NATIVE ? 4184 : 4173;
const PREBUILT = process.env.PLAYWRIGHT_PREBUILT === '1';
const PREVIEW = `./node_modules/.bin/vite preview --host 127.0.0.1 --port ${PORT} --strictPort${NATIVE ? ' --outDir dist-mobile' : ''}`;
const WEB_SERVER_COMMAND = PREBUILT ? PREVIEW : `./node_modules/.bin/vite build${NATIVE ? ' --mode native' : ''} && ${PREVIEW}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 150_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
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
