import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testDir: './tests/prototype',
  outputDir: 'test-results/motion-prototype',
  use: { ...base.use, baseURL: 'http://127.0.0.1:4345', trace: 'on', video: 'on',
    locale: 'en-US', timezoneId: 'UTC', colorScheme: 'dark', deviceScaleFactor: 1 },
  webServer: { command: 'npm run preview -- --port 4345 --ignore-lock', url: 'http://127.0.0.1:4345', reuseExistingServer: false,
    timeout: 30000, env: { ASTRO_TELEMETRY_DISABLED: '1', QEVRION_PREVIEW_DRAFTS: 'true', SITE_URL: '' } },
});
