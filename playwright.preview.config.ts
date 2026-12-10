import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testDir: './tests/preview',
  outputDir: 'test-results/draft-preview',
  use: { ...base.use, baseURL: 'http://127.0.0.1:4343', reducedMotion: 'reduce' },
  webServer: { command: 'npm run preview -- --port 4343 --ignore-lock', url: 'http://127.0.0.1:4343', reuseExistingServer: false, timeout: 30000, env: { ASTRO_TELEMETRY_DISABLED: '1' } },
});
