import { test, expect } from '@playwright/test';
import { matrixDifference, observeRenderedView, renderedView } from '../helpers/webgl-view';

interface LoadEvidence {
  initial: { mainTop: number; navHidden: boolean; toggleHidden: boolean } | null;
  shifts: { time: number; value: number; sources: string[] }[];
}

interface HeadlinePaint { startTime: number; renderTime: number; criticalHero: boolean }

interface LoadWindow extends Window {
  __qevrionLoadEvidence?: LoadEvidence;
  __qevrionHeadlinePaints?: HeadlinePaint[];
}

test('static hero paints while the 3D module is pending, then WebGL starts automatically', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 412, height: 823 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observeRenderedView(page);
  await page.addInitScript(() => {
    const paints: HeadlinePaint[] = [];
    (window as LoadWindow).__qevrionHeadlinePaints = paints;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const paint = entry as PerformanceEntry & { renderTime: number; element?: Element | null };
        paints.push({ startTime: paint.startTime, renderTime: paint.renderTime, criticalHero: Boolean(paint.element?.closest('#hero-title, .hero-environment, .orbital-poster, .hero-foreground')) });
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });

  let modulePending = false;
  let releaseScene!: () => void;
  const sceneGate = new Promise<void>(resolve => { releaseScene = resolve; });
  await page.route(/\/_astro\/HeroScene\.[^/]+\.js(?:\?.*)?$/, async route => {
    modulePending = true;
    await sceneGate;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => modulePending, { message: 'Normal motion automatically requests the real scene module' }).toBe(true);
    await expect(page.locator('#hero-title')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore our products', exact: true })).toHaveAttribute('href', '/products/');
    await expect(page.locator('.orbital-poster')).toBeVisible();
    await expect(page.locator('.orbital-poster')).toHaveCSS('opacity', '1');
    await page.locator('.orbital-poster').evaluate(image => (image as HTMLImageElement).decode());
    const poster = await page.locator('.orbital-poster').evaluate(image => {
      const img = image as HTMLImageElement;
      return { src: img.currentSrc, width: img.naturalWidth, height: img.naturalHeight, loading: img.loading, priority: img.fetchPriority };
    });
    expect(new URL(poster.src).pathname).toMatch(/\.avif$/);
    expect(poster.width).toBeGreaterThan(0);
    expect(poster.height).toBe(poster.width);
    expect(poster.loading).toBe('eager');
    expect(poster.priority).toBe('high');
    await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'poster');
    await expect(page.locator('.hero-experience canvas')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('paint')
      .find(entry => entry.name === 'first-contentful-paint')?.startTime ?? 0),
    { message: 'Content paints without waiting for the held scene module' }).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => (window as LoadWindow).__qevrionHeadlinePaints
      ?.some(paint => paint.criticalHero && paint.renderTime > 0) ?? false),
    { message: 'Native LCP evidence identifies static hero content while the scene is still unavailable' }).toBe(true);
    const pendingEvidence = await page.evaluate(() => ({
      observedAt: performance.now(),
      fcp: performance.getEntriesByType('paint').find(entry => entry.name === 'first-contentful-paint')?.startTime,
      headlinePaints: (window as LoadWindow).__qevrionHeadlinePaints,
      canvasCount: document.querySelectorAll('.hero-experience canvas').length,
    }));
    await testInfo.attach('critical-poster-decoded', { body: JSON.stringify(poster), contentType: 'application/json' });
    await testInfo.attach('hero-painted-with-scene-pending', { body: JSON.stringify(pendingEvidence, null, 2), contentType: 'application/json' });
    const pendingScreenshot = testInfo.outputPath('hero-before-scene.png');
    await page.screenshot({ path: pendingScreenshot });
    await testInfo.attach('hero-before-scene', { path: pendingScreenshot, contentType: 'image/png' });

    // Fetch initiation may precede paint; the scene must not be a rendering
    // dependency. Release the real module and verify automatic rendered motion.
    releaseScene();
    await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
    const canvas = page.locator('.hero-experience canvas');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
    await expect.poll(() => renderedView(canvas)).not.toBeNull();
    const initialView = (await renderedView(canvas))!;
    expect(initialView.drawCalls).toBeGreaterThan(0);
    expect(initialView.triangles).toBeGreaterThan(0);
    expect(initialView.points).toBeGreaterThan(0);
    await expect.poll(async () => matrixDifference((await renderedView(canvas))?.sculptureMatrix, initialView.sculptureMatrix),
      { message: 'Automatic sculpture animation advances after loading' }).toBeGreaterThan(1e-6);
    const completedEvidence = await page.evaluate(() => ({
      fcp: performance.getEntriesByType('paint').find(entry => entry.name === 'first-contentful-paint')?.startTime,
      sceneRequests: performance.getEntriesByType('resource')
        .filter(entry => /\/(?:HeroScene|three-core|three-webgl)\.[^/]+\.js(?:\?|$)/.test(entry.name))
        .map(entry => ({ url: entry.name, startTime: entry.startTime, duration: entry.duration })),
    }));
    expect(completedEvidence.sceneRequests).toHaveLength(3);
    await testInfo.attach('completed-scene-state-and-timings', { body: JSON.stringify({ ...completedEvidence, initialView, animatedView: await renderedView(canvas) }, null, 2), contentType: 'application/json' });
    const completedScreenshot = testInfo.outputPath('hero-after-scene.png');
    await page.screenshot({ path: completedScreenshot });
    await testInfo.attach('hero-after-scene', { path: completedScreenshot, contentType: 'image/png' });
  } finally {
    releaseScene();
    await page.unrouteAll({ behavior: 'wait' });
  }
});

for (const width of [375, 412]) {
  test(`mobile startup preserves content position at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 823 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
      const evidence: LoadEvidence = { initial: null, shifts: [] };
      (window as LoadWindow).__qevrionLoadEvidence = evidence;
      const observer = new MutationObserver(() => {
        const main = document.querySelector('main');
        const nav = document.querySelector<HTMLElement>('#primary-navigation');
        const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle');
        if (main && nav && toggle) {
          evidence.initial = { mainTop: main.getBoundingClientRect().top, navHidden: Boolean(nav.hidden), toggleHidden: Boolean(toggle.hidden) };
          observer.disconnect();
        }
      });
      observer.observe(document, { childList: true, subtree: true });
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] };
          if (!shift.hadRecentInput) evidence.shifts.push({
            time: shift.startTime, value: shift.value,
            sources: (shift.sources ?? []).map(source => source.node instanceof Element ? source.node.id || source.node.localName : 'text'),
          });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    // Delay external modules, without blocking them, to exercise progressive
    // initialization independently of hydration/network speed.
    await page.route('**/_astro/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 250));
      await route.continue();
    });
    await page.goto('/');
    await expect(page.locator('.hero-experience')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
    await page.waitForLoadState('networkidle');
    const evidence = await page.evaluate(() => (window as LoadWindow).__qevrionLoadEvidence);
    expect(evidence?.initial, 'Capture the first parsed main position').toBeTruthy();
    expect(evidence!.initial!.navHidden, 'Menu is collapsed before main is parsed').toBe(true);
    expect(evidence!.initial!.toggleHidden).toBe(false);
    const finalTop = await page.locator('main').evaluate(main => main.getBoundingClientRect().top);
    expect(evidence!.initial!.mainTop).toBeCloseTo(finalTop, 1);
    let cls = 0, session = 0, sessionStart = 0, previous = 0;
    for (const shift of evidence!.shifts) {
      if (shift.time - previous < 1000 && shift.time - sessionStart < 5000) session += shift.value;
      else { session = shift.value; sessionStart = shift.time; }
      previous = shift.time;
      cls = Math.max(cls, session);
    }
    await testInfo.attach('startup-layout-evidence', { body: JSON.stringify({ width, cls, finalTop, ...evidence }, null, 2), contentType: 'application/json' });
    expect(cls, 'Startup CLS with normal motion and a real initialized WebGL scene').toBeLessThanOrEqual(0.1);
    await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false');
  });
}
