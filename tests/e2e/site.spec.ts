import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { matrixDifference, observeRenderedView, renderedView, viewDifference } from '../helpers/webgl-view';
import { clippedControls } from '../helpers/responsive-bounds';

const widths = [320, 375, 390, 430, 768, 1024, 1440, 1920];
const pages = ['/', '/products/', '/about/', '/contact/', '/privacy/', '/terms/', '/refunds/', '/404.html'];

test('homepage, navigation, and supporting pages are reachable', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('INTELLIGENCE BEYOND REALITY');
  await page.getByRole('link', { name: 'Explore our products', exact: true }).click();
  await expect(page).toHaveURL(/\/products\//);
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('main')).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test('mobile navigation supports open, Escape, and real links', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /^(Open|Close) navigation$/ });
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const originalToggle = await toggle.elementHandle();
  await expect(toggle).toHaveAccessibleName('Open navigation');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAccessibleName('Close navigation');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(navigation).toBeVisible();
  expect(await toggle.evaluate((element, original) => element === original, originalToggle)).toBe(true);
  // Escape must restore focus even when focus has moved into the menu.
  await navigation.getByRole('link', { name: 'Products', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAccessibleName('Open navigation');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAccessibleName('Close navigation');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await navigation.getByRole('link', { name: 'Products', exact: true }).click();
  await expect(page).toHaveURL(/\/products\//);
  await expect(navigation).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toHaveAccessibleName('Open navigation');
});

for (const width of widths) {
  test(`responsive pages have no overflow or clipped controls at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const path of pages) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} overflow at ${width}`).toBe(true);
      // Horizontal showcase tabs have their own bounded scrollport. The
      // mobile-showcase suite checks that every item can be reached and focused.
      const clipped = await clippedControls(page);
      expect(clipped, `${path} clipped controls at ${width}`).toEqual([]);
      const name = `${path === '/' ? 'home' : path.replaceAll('/', '')}-${width}`;
      const screenshot = info.outputPath(`${name}.png`);
      await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
      await info.attach(name, { path: screenshot, contentType: 'image/png' });
    }
  });
}

test('catalog category links, search, URL state, and reset work', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#universe').getByRole('link').filter({ hasText: 'AI & agents' }).click();
  await expect(page.getByRole('button', { name: 'AI & agents', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Search products').fill('<script>alert(1)</script>');
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByRole('status')).toContainText('0 products');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByLabel('Search products')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'All products', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/products/?category=invalid&sort=invalid');
  await expect(page.getByRole('button', { name: 'All products', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('draft records and purchase links are absent from the default build', async ({ page, request }) => {
  await page.goto('/products/');
  await expect(page.locator('[data-product]')).toHaveCount(0);
  expect((await request.get('/products/schema-example/')).status()).toBe(404);
  await expect(page.locator('a[href*="lemonsqueezy.com"]')).toHaveCount(0);
});

test('unknown routes return a useful 404', async ({ page }) => {
  const response = await page.goto('/not-a-real-route/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Back to homepage' })).toBeVisible();
});

test('reduced motion uses the poster without downloading Three.js', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Explore in 3D' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  const sceneChunks = await page.evaluate(() => performance.getEntriesByType('resource').filter((entry) => /HeroScene/.test(entry.name)).length);
  expect(sceneChunks).toBe(0);
});

test('real WebGL hero renders and supports drag, rotation, pause, and reset', async ({ page }) => {
  await observeRenderedView(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Pause motion' }).click();
  await expect(page.getByRole('button', { name: 'Play motion' })).toHaveAttribute('aria-pressed', 'true');
  const canvas = page.locator('.hero-experience canvas');
  await expect(canvas).toHaveCount(1);
  await expect.poll(() => renderedView(canvas), { message: 'Scene probe reports a completed render for the hero canvas' }).not.toBeNull();
  const initialView = (await renderedView(canvas))!;
  expect(initialView.drawCalls).toBeGreaterThan(0);
  expect(initialView.triangles).toBeGreaterThan(0);
  expect(initialView.points).toBeGreaterThan(0);
  const before = await canvas.screenshot();
  await page.getByRole('button', { name: 'Rotate sculpture right' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => viewDifference(await renderedView(canvas), initialView)).toBeGreaterThan(0.01);
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  const rotatedView = (await renderedView(canvas))!;
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Hero canvas has no bounds');
  const pointer = { x: box.x + box.width * 0.75, y: box.y + box.height * 0.68 };
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, pointer)).toBe('CANVAS');
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.down();
  await page.mouse.move(pointer.x + 70, pointer.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => viewDifference(await renderedView(canvas), rotatedView), { message: 'Pointer drag changes the actual camera view' }).toBeGreaterThan(0.01);
  const draggedView = (await renderedView(canvas))!;
  await page.getByRole('button', { name: 'Rotate sculpture left' }).click();
  await page.getByRole('button', { name: 'Reset sculpture view' }).click();
  await expect.poll(async () => viewDifference(await renderedView(canvas), initialView)).toBeLessThan(0.00001);
  const resetView = (await renderedView(canvas))!;
  expect(resetView.frame).toBeGreaterThan(draggedView.frame);
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.down();
  await page.mouse.move(pointer.x + 70, pointer.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => viewDifference(await renderedView(canvas), resetView), { message: 'drag changes the rendered camera' }).toBeGreaterThan(0.01);
  const secondDrag = (await renderedView(canvas))!;
  await page.getByRole('button', { name: 'Reset sculpture view' }).click();
  await expect.poll(async () => viewDifference(await renderedView(canvas), initialView), { message: 'reset restores the rendered camera' }).toBeLessThan(0.00001);
  const secondReset = (await renderedView(canvas))!;
  expect(secondReset.frame).toBeGreaterThan(secondDrag.frame);
  for (const state of [rotatedView, draggedView, resetView, secondDrag, secondReset]) {
    expect(matrixDifference(state.sculptureMatrix, initialView.sculptureMatrix), 'Paused sculpture pose is preserved').toBeLessThan(1e-6);
    expect(matrixDifference(state.coreMatrix, initialView.coreMatrix), 'Paused core pose is preserved').toBeLessThan(1e-6);
  }
  await mkdir('artifacts/webgl-state-fix-002/screenshots', { recursive: true });
  await canvas.screenshot({ path: 'artifacts/webgl-state-fix-002/screenshots/webgl-reset.png' });
  await writeFile('artifacts/webgl-state-fix-002/desktop-scene-states.json', JSON.stringify({ initialView, rotatedView, draggedView, resetView, secondDrag, secondReset }, null, 2));
  expect(errors).toEqual([]);
});

test('WebGL failure keeps a usable poster and navigation', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type.includes('webgl')) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('.orbital-poster')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore our products', exact: true })).toBeVisible();
});

test('core content and navigation remain usable without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect(page.locator('.navigation-atmosphere')).toBeHidden();
  await expect(page.locator('.navigation-caption')).toBeHidden();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Products', exact: true }).click();
  await expect(page.getByText('A universe taking shape.', { exact: true })).toBeVisible();
  await context.close();
});

test('keyboard skip link and catalog controls are reachable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/products/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Search products')).toBeFocused();
});

test('all main pages pass automated WCAG 2.2 AA checks', async ({ page }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of pages) {
      await page.goto(path);
      const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      await mkdir('artifacts/verification-001/accessibility', { recursive: true });
      await writeFile(`artifacts/verification-001/accessibility/${path === '/' ? 'home' : path.replaceAll('/', '')}-${width}.json`, JSON.stringify(report, null, 2));
      expect(report.violations, `${path} at ${width}px`).toEqual([]);
    }
  }
});

for (const width of [390, 1440]) {
  for (const [path, name] of [['/', 'home'], ['/products/', 'catalog']] as const) {
    test(`@visual ${name} ${width}px matches an existing approved baseline`, async ({ page }, testInfo) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      if (name === 'home') await expect(page.getByRole('button', { name: 'Explore in 3D' })).toBeVisible();
      const filename = `${name}-${width}.png`;
      await mkdir('artifacts/verification-001/screenshots', { recursive: true });
      await page.screenshot({ path: `artifacts/verification-001/screenshots/${filename}`, fullPage: true });
      test.skip(!existsSync(testInfo.snapshotPath(filename)), 'UNVERIFIED: no approved reference; candidate preserved without creating a baseline.');
      await expect(page).toHaveScreenshot(filename, { fullPage: true });
    });
  }
}
