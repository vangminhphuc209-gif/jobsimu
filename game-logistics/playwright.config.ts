import { defineConfig, devices } from '@playwright/test';

const mode = process.env.GAME_TEST_MODE || 'ci';
const isLive = mode === 'live';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: isLive ? 0 : 90_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: !isLive,
    trace: isLive ? 'on' : 'on-first-retry',
    video: isLive ? 'on' : 'off',
    screenshot: 'only-on-failure',
    launchOptions: {
      args: [
        ...(isLive ? ['--start-maximized'] : []),
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    },
  },
  projects: isLive
    ? [
        {
          name: 'chromium-live',
          use: {
            viewport: null,
          },
        },
      ]
    : [
        {
          name: 'chromium-desktop',
          use: {
            ...devices['Desktop Chrome'],
            viewport: { width: 1440, height: 900 },
          },
        },
        {
          name: 'chromium-mobile',
          use: {
            ...devices['Pixel 5'],
            viewport: { width: 360, height: 800 },
          },
        },
      ],
  webServer: {
    command: 'npm run dev -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
