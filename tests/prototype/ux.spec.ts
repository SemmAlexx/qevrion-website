import { test, expect, devices, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { nextPrototypeView } from '../helpers/prototype-view';

const route = '/lab/motion/';
const chapters = ['planet', 'journey', 'interface', 'possibility'];
const markers = [...chapters.flatMap(id => [`#${id} .prototype-title`, `#${id} .prototype-action`]),
  '#interface .prototype-interface a:nth-child(1)', '#interface .prototype-interface a:nth-child(2)',
  '#interface .prototype-interface a:nth-child(3)', '[data-showcase] h2', 'footer a'];

async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path });
  await info.attach(name, { path, contentType: 'image/png' });
}

async function overlay(page: Page, info: TestInfo, label: string) {
  const toggle = page.locator('.menu-toggle');
  if (await toggle.isHidden()) {
    // Wide landscape uses the existing desktop navigation, not a hidden menu.
    expect(await page.locator('#primary-navigation a').evaluateAll(links => links.every(link => {
      const r = link.getBoundingClientRect(); return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
    }))).toBe(true);
    return;
  }
  // Observe the whole cycle, including frames after focus restoration. A single
  // scrollY read can pass just before the browser starts a smooth focus scroll.
  const observation = await page.evaluateHandle(() => {
    const samples: { time: number; reason: string; y: number; viewport: number[]; documentHeight: number;
      anchor: number; focus: string; locked: boolean }[] = [];
    const sample = (reason: string) => {
      const v = visualViewport;
      const heading = document.querySelector('#planet .prototype-title')!;
      const active = document.activeElement;
      samples.push({ time: performance.now(), reason, y: scrollY,
        viewport: [innerWidth, innerHeight, v?.offsetLeft ?? 0, v?.offsetTop ?? 0, v?.width ?? innerWidth, v?.height ?? innerHeight, v?.scale ?? 1],
        documentHeight: document.documentElement.scrollHeight, anchor: heading.getBoundingClientRect().top + scrollY,
        focus: active ? `${active.tagName}.${active.className}` : '', locked: document.documentElement.dataset.navigationOpen === 'true' });
    };
    const scroll = () => sample('scroll'); const focus = () => sample('focusin');
    document.addEventListener('scroll', scroll, true); document.addEventListener('focusin', focus, true);
    let frame = 0;
    const tick = () => { sample('frame'); frame = requestAnimationFrame(tick); };
    sample('before-open'); frame = requestAnimationFrame(tick);
    return { mark: (reason: string) => sample(reason), finish: () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', scroll, true); document.removeEventListener('focusin', focus, true);
      sample('finished'); return samples;
    } };
  });
  let evidence!: { samples: unknown[]; maxScrollDelta: number; maxViewportDelta: number };
  try {
    const box = await toggle.boundingBox();
    if (!box) throw new Error('Navigation toggle missing');
    const size = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    // Coordinate input cannot auto-scroll an out-of-view toggle into view.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const panel = page.locator('.navigation-shell');
    await expect(panel).toHaveCSS('opacity', '1');
    const coverage = await panel.evaluate(element => {
      const b = element.getBoundingClientRect(); const viewport = visualViewport;
      const right = (viewport?.offsetLeft ?? 0) + (viewport?.width ?? innerWidth);
      const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight);
      return { left: b.left, top: b.top, right: b.right - right, bottom: b.bottom - bottom,
        hit: [1, innerHeight / 2, innerHeight - 1].every(y => [1, innerWidth / 2, innerWidth - 1].every(x =>
          Boolean(document.elementFromPoint(x, y)?.closest('.site-header')))) };
    });
    expect(coverage.left).toBeLessThanOrEqual(0); expect(coverage.top).toBeLessThanOrEqual(0);
    expect(coverage.right).toBeGreaterThanOrEqual(-1); expect(coverage.bottom).toBeGreaterThanOrEqual(-1);
    expect(coverage.hit).toBe(true);
    expect(await page.locator('#primary-navigation a, .menu-toggle').evaluateAll(elements => elements.every(element => {
      const b = element.getBoundingClientRect(); return b.height >= 44 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
    }))).toBe(true);
    await capture(page, info, `${label}-navigation`);
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    await expect(panel).toBeHidden();
    await observation.evaluate(observer => observer.mark('closed-and-focused'));
    // An observation window, not a new baseline or an eventual-correct-position
    // assertion. Every sampled position must preserve the original 1px guarantee.
    await page.waitForTimeout(500);
    await expect(toggle).toBeFocused();
    await capture(page, info, `${label}-navigation-closed`);
    expect(await page.locator('main').evaluate(element => element instanceof HTMLElement && element.inert)).toBe(false);
    expect(await page.locator('html').getAttribute('data-navigation-open')).toBeNull();
  } finally {
    try {
      const samples = await observation.evaluate(observer => observer.finish());
      const before = samples[0]!;
      evidence = { samples, maxScrollDelta: Math.max(...samples.map(sample => Math.abs(sample.y - before.y))),
        maxViewportDelta: Math.max(...samples.flatMap(sample => sample.viewport.map((value, index) => Math.abs(value - before.viewport[index]!)))) };
      await info.attach(`${label}-overlay-position`, { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' });
    } finally { await observation.dispose(); }
  }
  expect(evidence.maxScrollDelta, `${label}: page moved during/after navigation; see overlay-position attachment`).toBeLessThanOrEqual(1);
  expect(evidence.maxViewportDelta, `${label}: viewport changed during navigation`).toBeLessThanOrEqual(1);
}

async function nativeJourney(page: Page, info: TestInfo, input: 'wheel' | 'trackpad' | 'touch', inspectOverlay = false) {
  const evidence: unknown[] = [];
  const session = input === 'touch' ? await page.context().newCDPSession(page) : undefined;
  const step = input === 'trackpad' ? 48 : input === 'wheel' ? 480 : Math.min(200, Math.floor(page.viewportSize()!.height / 3));
  let inspectedOverlay = false;
  try {
    for (const direction of [1, -1]) {
      const seen = new Set<string>(); const photographed = new Set<string>();
      const maxSteps = Math.ceil(await page.evaluate(() => document.documentElement.scrollHeight) / step) + 40;
      for (let index = 0; index < maxSteps; index++) {
        const state = await page.evaluate(selectors => {
          const headerBottom = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
          const visible = selectors.filter(selector => {
            const element = document.querySelector(selector); if (!element) return false;
            const b = element.getBoundingClientRect();
            if (b.height <= 0 || b.left < 0 || b.right > innerWidth || b.top < Math.max(0, headerBottom) || b.bottom > innerHeight) return false;
            // The opening text lets pointer events through to the artwork;
            // headings need visible geometry, while links must also be hittable.
            if (!element.matches('a, button')) return getComputedStyle(element).visibility === 'visible';
            const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
            return Boolean(hit && element.contains(hit));
          });
          return { y: scrollY, max: document.documentElement.scrollHeight - innerHeight, visible,
            progress: document.querySelector<HTMLElement>('[data-motion-prototype]')!.dataset.progress,
            overflow: document.documentElement.scrollWidth > innerWidth };
        }, markers);
        evidence.push({ direction, input, ...state });
        expect(state.overflow).toBe(false);
        state.visible.forEach(selector => seen.add(selector));
        for (const chapter of chapters) {
          if (!photographed.has(chapter) && state.visible.includes(`#${chapter} .prototype-title`)) {
            photographed.add(chapter); await capture(page, info, `${input}-${direction > 0 ? 'forward' : 'reverse'}-${chapter}`);
          }
        }
        if (inspectOverlay && !inspectedOverlay && state.visible.includes('#journey .prototype-title')) {
          await overlay(page, info, 'mid-journey'); inspectedOverlay = true;
        }
        if (direction > 0 ? state.y >= state.max - 1 : state.y <= 1) break;
        if (session) {
          const { width, height } = page.viewportSize()!;
          await session.send('Input.synthesizeScrollGesture', { x: Math.floor(width * 0.7), y: Math.floor(height * 0.7),
            yDistance: -direction * step, gestureSourceType: 'touch', preventFling: true });
        } else {
          const { width, height } = page.viewportSize()!;
          await page.mouse.move(width * 0.72, height * 0.72);
          await page.mouse.wheel(0, direction * step);
        }
        await page.waitForFunction(({ y, sign }) => sign > 0 ? scrollY > y : scrollY < y, { y: state.y, sign: direction }, { timeout: 2500 });
        if (input === 'trackpad') await page.waitForTimeout(24); // Small successive native wheel events, no programmatic scroll.
      }
      expect(markers.filter(selector => !seen.has(selector)), `Unreachable content via ${input}, direction ${direction}`).toEqual([]);
      const end = await page.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight }));
      expect(direction > 0 ? Math.abs(end.max - end.y) : end.y).toBeLessThanOrEqual(1);
    }
    if (inspectOverlay) expect(inspectedOverlay).toBe(true);
  } finally {
    await session?.detach();
    await info.attach('native-journey', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' });
  }
}

for (const input of ['wheel', 'trackpad'] as const) {
  test(`UX recovery: native ${input} completes and reverses every desktop chapter`, async ({ page }, info) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 1440, height: 900 }); await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(route); await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    await nativeJourney(page, info, input);
  });
}

const phone = devices['iPhone 16 Pro Max']!;
const landscape = devices['iPhone 16 Pro Max landscape']!;
const mobileCases = [
  { name: '320 portrait', viewport: { width: 320, height: 568 } },
  { name: '375 portrait', viewport: { width: 375, height: 812 } },
  { name: '390 portrait', viewport: { width: 390, height: 844 } },
  { name: '430 portrait', viewport: { width: 430, height: 932 } },
  { name: 'iPhone 16 Pro Max browser viewport', viewport: phone.viewport },
  { name: 'iPhone 16 Pro Max expanded viewport', viewport: { width: 440, height: 956 } },
  { name: 'iPhone 16 Pro Max landscape', viewport: landscape.viewport },
  { name: 'wide short landscape', viewport: { width: 956, height: 440 } },
];
for (const profile of mobileCases) {
  test.describe(profile.name, () => {
    test.use({ viewport: profile.viewport, screen: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
      userAgent: phone.userAgent, reducedMotion: 'no-preference' });
    test('UX recovery: composed viewport, overlay and complete native touch journey', async ({ page }, info) => {
      test.setTimeout(180000);
      await page.goto(route); await page.evaluate(() => document.fonts.ready);
      expect(await page.locator('.prototype-stage').evaluate(element => getComputedStyle(element).position)).toBe('relative');
      const layout = await page.locator('.prototype-planet-frame').evaluate(element => {
        const p = element.getBoundingClientRect(); const stage = element.closest('.prototype-stage')!.getBoundingClientRect();
        const cta = document.querySelector('#planet .prototype-action')!.getBoundingClientRect();
        const short = innerHeight <= 600 && innerWidth >= 601;
        return { centerError: Math.abs(p.left + p.width / 2 - (stage.left + stage.width * (short ? .25 : .5))),
          left: p.left, right: p.right, width: innerWidth, ctaTop: cta.top, ctaBottom: cta.bottom, height: innerHeight,
          chaptersFullWidth: Array.from(document.querySelectorAll('[data-prototype-chapter]')).slice(1).every(article => Math.abs(article.getBoundingClientRect().width - innerWidth) <= 1) };
      });
      expect(layout.centerError).toBeLessThanOrEqual(1);
      expect(layout.left).toBeGreaterThanOrEqual(0); expect(layout.right).toBeLessThanOrEqual(layout.width);
      expect(layout.ctaTop).toBeGreaterThanOrEqual(0); expect(layout.ctaBottom).toBeLessThanOrEqual(layout.height);
      expect(layout.chaptersFullWidth).toBe(true);
      await capture(page, info, 'initial-usable-viewport');
      await overlay(page, info, 'initial');
      await nativeJourney(page, info, 'touch', true);
      const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      await info.attach('accessibility', { body: JSON.stringify(report), contentType: 'application/json' });
      expect(report.violations).toEqual([]);
      await info.attach('emulation', { body: JSON.stringify({ ...profile, engine: 'Chromium emulation; not physical iPhone/Safari', deviceScaleFactor: 3 }), contentType: 'application/json' });
    });
  });
}

for (const fixture of [
  { name: 'portrait', viewport: phone.viewport, top: 24, bottom: 34, left: 12, right: 12 },
  { name: 'landscape', viewport: landscape.viewport, top: 0, bottom: 21, left: 47, right: 47 },
]) test.describe(`explicit safe-area fixture ${fixture.name}`, () => {
  test.use({ viewport: fixture.viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  test('UX recovery: positive insets and reduced motion keep controls and scrolling usable', async ({ page }, info) => {
    test.setTimeout(180000);
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(route);
    // Chromium does not emulate a physical notch. This is a labeled CSS-inset
    // fixture, separate from the untouched normal-motion device measurements.
    await page.addStyleTag({ content: `body { --prototype-safe-top:${fixture.top}px !important; --prototype-safe-bottom:${fixture.bottom}px !important; --prototype-safe-left:${fixture.left}px !important; --prototype-safe-right:${fixture.right}px !important; }` });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.prototype-renderer canvas')).toHaveCount(0);
    expect(await page.locator('#planet .prototype-action').evaluate((element, bottom) => element.getBoundingClientRect().bottom <= innerHeight - bottom, fixture.bottom)).toBe(true);
    expect(await page.locator('.menu-toggle').evaluate((element, top) => element.getBoundingClientRect().top >= top, fixture.top)).toBe(true);
    expect(await page.locator('.header-inner').evaluate((element, insets) => {
      const b = element.getBoundingClientRect(); return b.left >= insets.left && b.right <= innerWidth - insets.right;
    }, fixture)).toBe(true);
    await overlay(page, info, 'safe-area');
    await nativeJourney(page, info, 'touch');
    await capture(page, info, 'safe-area-reduced-motion');
  });
});

for (const width of [440, 1440]) {
  test.describe(`image sampling ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, deviceScaleFactor: width === 440 ? 3 : 2, isMobile: width === 440, hasTouch: width === 440 });
    test('UX recovery: maximum intended scale has native poster pixels and bounded real texture sampling', async ({ page }, info) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.goto(route);
      const canvas = page.locator('.prototype-renderer canvas');
      await expect(page.locator('.prototype-stage')).toHaveAttribute('data-scene', 'ready', { timeout: 20000 });
      await nextPrototypeView(canvas, 'running');
      await page.getByRole('button', { name: 'Pause sequence' }).click();
      const state = await nextPrototypeView(canvas, 'paused');
      expect(state.cameraPosition[2]).toBeCloseTo(8, 3);
      const image = await page.locator('.prototype-poster').evaluate(async element => {
        const img = element as HTMLImageElement; await img.decode();
        const bitmap = await createImageBitmap(await (await fetch(img.currentSrc)).blob());
        const box = img.getBoundingClientRect(); const result = { source: img.currentSrc, pixelWidth: bitmap.width,
          requiredPixelWidth: box.width * devicePixelRatio, cssWidth: box.width };
        bitmap.close(); return result;
      });
      expect(image.pixelWidth).toBeGreaterThanOrEqual(Math.ceil(image.requiredPixelWidth) - 1);
      const metrics = await canvas.evaluate(element => new Promise<{ textureWidth: number; textureHeight: number; planetRadius: number; cameraDistance: number; fov: number; frameWidth: number; dpr: number }>(resolve => {
        element.addEventListener('qevrion:prototype-metrics', event => resolve((event as CustomEvent).detail), { once: true });
        element.dispatchEvent(new Event('qevrion:prototype-metrics-request'));
      }));
      expect(metrics.textureWidth).toBeGreaterThan(0); expect(metrics.textureHeight).toBeGreaterThan(0);
      expect(metrics.cameraDistance).toBeGreaterThan(metrics.planetRadius);
      const diameter = metrics.frameWidth * metrics.dpr * metrics.planetRadius / Math.sqrt(metrics.cameraDistance ** 2 - metrics.planetRadius ** 2) / Math.tan(metrics.fov * Math.PI / 360);
      const visibleTexels = metrics.textureWidth * Math.acos(metrics.planetRadius / metrics.cameraDistance) / Math.PI;
      expect(diameter).toBeGreaterThan(0);
      expect(diameter, 'Front-visible equatorial texture samples cover the maximum projected diameter').toBeLessThanOrEqual(visibleTexels + 2);
      await expect(page.locator('.prototype-canvas')).toHaveCSS('opacity', '1');
      await capture(page, info, 'maximum-scale-real-webgl');
      await info.attach('image-sampling', { body: JSON.stringify({ image, metrics, diameter, visibleTexels,
        limitation: 'Sampling budget only; material detail, compression and retinal sharpness require owner screenshot/video review.' }, null, 2), contentType: 'application/json' });
    });
  });
}
