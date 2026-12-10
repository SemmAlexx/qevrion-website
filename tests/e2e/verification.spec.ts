import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { matrixDifference, observeRenderedView, renderedView, viewDifference } from '../helpers/webgl-view';

const artifactDirectory = 'artifacts/verification-001';
const routes = ['/', '/products/', '/about/', '/contact/', '/privacy/', '/terms/', '/refunds/', '/404.html'];

test('important pages have no console, runtime, network or decoded-image errors', async ({ page }) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('requestfailed', request => errors.push(`${request.url()}: ${request.failure()?.errorText}`));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of routes) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const broken = await page.locator('img').evaluateAll(images => images
      .filter((image): image is HTMLImageElement => image instanceof HTMLImageElement)
      // Lazy offscreen/hidden media is decoded when visited. Milestone 2 tests
      // select every panel; the first-view audit must not force eager loading.
      .filter(image => {
        const bounds = image.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 && bounds.bottom > 0 && bounds.top < innerHeight
          && bounds.right > 0 && bounds.left < innerWidth && (!image.complete || image.naturalWidth === 0);
      })
      .map(image => image.src));
    expect(broken, route).toEqual([]);
  }
  await mkdir(artifactDirectory, { recursive: true });
  await writeFile(`${artifactDirectory}/browser-console.json`, JSON.stringify({ errors, warnings }, null, 2));
  expect(errors).toEqual([]);
});

test('mobile controls and paused 3D sculpture respond to touch gestures', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await observeRenderedView(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Open navigation' }).tap();
    const toggle = page.getByRole('button', { name: /^(Open|Close) navigation$/ });
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(toggle).toHaveAccessibleName('Close navigation');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(navigation).toBeVisible();
    await toggle.tap();
    await expect(toggle).toHaveAccessibleName('Open navigation');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(navigation).toBeHidden();
    await toggle.tap();
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Products', exact: true }).tap();
    await expect(page).toHaveURL(/\/products\//);
    await expect(navigation).toBeHidden();
    await expect(toggle).toHaveAccessibleName('Open navigation');
    await page.getByRole('button', { name: 'AI & agents', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'AI & agents', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/');
    await page.getByRole('button', { name: 'Explore in 3D' }).tap();
    await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'ready');
    const canvas = page.locator('.hero-experience canvas');
    await expect(canvas).toHaveCount(1);
    await canvas.scrollIntoViewIfNeeded();
    await expect.poll(() => renderedView(canvas), { message: 'Scene probe reports a completed render for the hero canvas' }).not.toBeNull();
    const before = (await renderedView(canvas))!;
    expect(before.matrix).toHaveLength(16);
    expect(before.drawCalls).toBeGreaterThan(0);
    expect(before.triangles).toBeGreaterThan(0);
    expect(before.points).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Pause motion' })).toHaveCount(0);
    const evidenceDirectory = 'artifacts/webgl-state-fix-002/screenshots';
    await mkdir(evidenceDirectory, { recursive: true });
    await canvas.screenshot({ path: `${evidenceDirectory}/touch-before.png` });
    const bounds = await canvas.boundingBox();
    if (!bounds) throw new Error('No touch canvas bounds');
    // The cinematic hero has real text/CTAs over the upper canvas. Exercise the
    // unobstructed lower scene, and prove the gesture actually hits the canvas.
    const x = bounds.x + bounds.width * 0.45;
    const y = bounds.y + bounds.height * 0.72;
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, { x, y })).toBe('CANVAS');
    const session = await context.newCDPSession(page);
    const drag = async () => {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 6; step++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + step * 10, y }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await drag();
    await expect.poll(async () => viewDifference(await renderedView(canvas), before), { message: 'Touch drag changes the rendered camera view' }).toBeGreaterThan(0.01);
    const dragged = (await renderedView(canvas))!;
    await canvas.screenshot({ path: `${evidenceDirectory}/touch-dragged.png` });
    await page.getByRole('button', { name: 'Reset sculpture view' }).tap();
    await expect.poll(async () => viewDifference(await renderedView(canvas), before), { message: 'Reset restores the rendered camera position and orientation' }).toBeLessThan(0.00001);
    const reset = (await renderedView(canvas))!;
    expect(reset.frame).toBeGreaterThan(dragged.frame);
    await canvas.screenshot({ path: `${evidenceDirectory}/touch-reset.png` });
    // A second gesture must work after reset, ruling out stuck pointer state.
    await drag();
    await expect.poll(async () => viewDifference(await renderedView(canvas), reset)).toBeGreaterThan(0.01);
    const secondDrag = (await renderedView(canvas))!;
    await page.getByRole('button', { name: 'Reset sculpture view' }).tap();
    await expect.poll(async () => viewDifference(await renderedView(canvas), before)).toBeLessThan(0.00001);
    const secondReset = (await renderedView(canvas))!;
    expect(secondReset.frame).toBeGreaterThan(secondDrag.frame);
    for (const state of [dragged, reset, secondDrag, secondReset]) {
      expect(matrixDifference(state.sculptureMatrix, before.sculptureMatrix), 'Reduced motion preserves the sculpture pose').toBeLessThan(1e-6);
      expect(matrixDifference(state.coreMatrix, before.coreMatrix), 'Reduced motion preserves the core pose').toBeLessThan(1e-6);
    }
    await writeFile('artifacts/webgl-state-fix-002/touch-scene-states.json', JSON.stringify({ before, dragged, reset, secondDrag, secondReset }, null, 2));
  } finally {
    await context.close();
  }
});

test('animation runs normally and stops when reduced motion is enabled live', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'ready');
  const canvas = page.locator('canvas');
  const moving = await canvas.screenshot();
  await expect.poll(async () => (await canvas.screenshot()).equals(moving)).toBe(false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByRole('button', { name: 'Pause motion' })).toHaveCount(0);
  await expect.poll(async () => {
    const first = await canvas.screenshot();
    await page.waitForTimeout(200);
    return (await canvas.screenshot()).equals(first);
  }).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
});

test('scroll reveal animations finish visibly and remain still with reduced motion', async ({ page }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    const target = page.locator('.contact-strip[data-reveal]');
    await target.evaluate(element => {
      element.setAttribute('data-observed-animation', 'false');
      const observer = new MutationObserver(() => {
        if ((element as HTMLElement).style.opacity) element.setAttribute('data-observed-animation', 'true');
      });
      observer.observe(element, { attributes: true, attributeFilter: ['style'] });
    });
    await target.scrollIntoViewIfNeeded();
    if (reducedMotion === 'no-preference') await expect(target).toHaveAttribute('data-observed-animation', 'true');
    else await page.waitForTimeout(800);
    await expect(target).toHaveCSS('opacity', '1');
    await expect(target).toHaveCSS('transform', 'none');
    if (reducedMotion === 'reduce') await expect(target).toHaveAttribute('data-observed-animation', 'false');
  }
});
