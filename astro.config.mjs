import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { resolveBuildSettings } from './src/lib/build-settings.ts';
import { bundleReport } from './scripts/bundle-report.mjs';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
const settings = resolveBuildSettings({ ...env, ...process.env });

export default defineConfig({
  site: settings.site,
  output: 'static',
  outDir: settings.outDir,
  cacheDir: settings.cacheDir,
  trailingSlash: 'always',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss(), bundleReport(process.env.QEVRION_BUNDLE_REPORT)],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/, priority: 20 },
              { name: 'three-webgl', test: /node_modules[\\/]three[\\/]build[\\/]three\.module\.js$/, priority: 10 },
            ],
          },
        },
      },
    },
  },
  // The shared stylesheet is ~9 kB gzip. Inline it to avoid the measured
  // render-blocking round trip; keep its rules and visual behavior unchanged.
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
