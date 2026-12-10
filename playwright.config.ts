import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  expect: { timeout: 10000, toHaveScreenshot: { maxDiffPixelRatio: 0.015, animations: 'disabled' } },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4341',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH, chromiumSandbox: true },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: { command: 'npm run preview -- --port 4341 --ignore-lock', url: 'http://127.0.0.1:4341', reuseExistingServer: false, timeout: 30000, env: { ASTRO_TELEMETRY_DISABLED: '1' } },
});
