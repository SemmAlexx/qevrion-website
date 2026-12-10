import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { preview } from 'astro';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';

const directory = process.env.QEVRION_PERF_DIR || 'artifacts/seo-performance';
await mkdir(`${directory}/screenshots`, { recursive: true });
const version = JSON.parse(await readFile(new URL('../node_modules/lighthouse/package.json', import.meta.url), 'utf8')).version;
const conditions = { generatedAt: new Date().toISOString(), lighthouseVersion: version, node: process.version, platform: process.platform, architecture: process.arch, build: 'production Astro preview', screenshotViewports: [390, 1440], screenshotReducedMotion: 'reduce', measurementsReducedMotion: 'browser default', targets: { performance: 95, accessibility: 95, seo: 95, lcpMs: 2500, cls: 0.1, inpMs: 200 } };
const measurements = [];
const screenshots = [];
const server = await preview({ server: { host: '127.0.0.1', port: 4344 }, logLevel: 'warn' });
const origin = `http://127.0.0.1:${server.port}`;
let chrome;
let browser;
let failure;
let phase = 'browser-launch';
let profileDirectory;
try {
  profileDirectory = await mkdtemp(resolve(`${directory}/chrome-profile-`));
  chrome = await launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ['--headless=new'], userDataDir: profileDirectory, connectionPollInterval: 250, maxConnectionRetries: 40 });
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${chrome.port}`);
  conditions.browser = browser.version();
  phase = 'screenshots';
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC', colorScheme: 'dark', reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      for (const [path, name] of [['/', 'home'], ['/products/', 'catalog']]) {
        await page.goto(new URL(path, origin).href, { waitUntil: 'networkidle' });
        if (name === 'home') await page.getByRole('button', { name: 'Explore in 3D' }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        const file = `screenshots/${name}-${width}.png`;
        await page.screenshot({ path: `${directory}/${file}`, fullPage: true, animations: 'disabled' });
        screenshots.push({ path, width, file, status: 'CANDIDATE', comparison: 'UNVERIFIED: human acceptance / approved reference required' });
      }
    } finally { await context.close(); }
  }
  phase = 'lighthouse';
  for (const [path, name] of [['/', 'home'], ['/products/', 'catalog']]) {
    for (const preset of ['mobile', 'desktop']) {
      const result = await lighthouse(new URL(path, origin).href, { port: chrome.port, output: ['html', 'json'], onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], ...(preset === 'desktop' ? { preset: 'desktop' } : {}) });
      if (!result) throw new Error('Lighthouse returned no report.');
      await writeFile(`${directory}/${name}-${preset}.html`, result.report[0]);
      await writeFile(`${directory}/${name}-${preset}.json`, result.report[1]);
      const report = result.lhr;
      const metrics = { path, preset, performance: report.categories.performance.score * 100, accessibility: report.categories.accessibility.score * 100, seo: report.categories.seo.score * 100, lcpMs: report.audits['largest-contentful-paint'].numericValue, cls: report.audits['cumulative-layout-shift'].numericValue, tbtMs: report.audits['total-blocking-time'].numericValue, inp: 'UNVERIFIED: no real-user interaction/field dataset', settings: report.configSettings };
      measurements.push(metrics);
      console.log(JSON.stringify(metrics));
      if (metrics.performance < 95 || metrics.accessibility < 95 || metrics.seo < 95 || metrics.lcpMs > 2500 || metrics.cls > 0.1) process.exitCode = 1;
    }
  }
} catch (error) {
  failure = String(error);
  console.error(failure);
  process.exitCode = 1;
} finally {
  const cleanup = await Promise.allSettled([
    Promise.resolve().then(() => browser?.close()),
    Promise.resolve().then(() => chrome?.kill()),
    server.stop(),
  ]);
  const cleanupErrors = cleanup.filter(result => result.status === 'rejected').map(result => String(result.reason));
  const launchStderr = failure && profileDirectory ? await readFile(`${profileDirectory}/chrome-err.log`, 'utf8').catch(() => '') : '';
  await writeFile(`${directory}/measurements.json`, JSON.stringify({ status: failure ? phase === 'browser-launch' ? 'BLOCKED' : 'FAIL' : process.exitCode ? 'FAIL' : 'PASS', conditions, origin, measurements, failure, phase, launchStderr: launchStderr.slice(0, 4000), cleanupErrors, limitations: ['Lighthouse lab measurements are not field Core Web Vitals.', 'TBT is not INP. INP and 75th-percentile field metrics remain unverified.', 'Local Astro preview does not apply the repository Nginx production caching/security configuration.'] }, null, 2) + '\n');
  await writeFile(`${directory}/screenshots/manifest.json`, JSON.stringify({ status: screenshots.length === 4 ? 'CANDIDATES_CAPTURED' : 'BLOCKED', screenshots, approvedBaselinesCreated: 0, visualRegression: 'UNVERIFIED', failure }, null, 2) + '\n');
}
