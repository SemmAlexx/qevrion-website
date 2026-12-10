import { test, expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clippedControls } from '../helpers/responsive-bounds';

test.use({ reducedMotion: 'reduce', isMobile: true, hasTouch: true, deviceScaleFactor: 1,
  locale: 'en-US', timezoneId: 'UTC', colorScheme: 'dark', trace: 'on', video: 'on' });

async function focusInsideScrollport(tab: Locator) {
  await expect(tab).toBeFocused();
  await expect.poll(() => tab.evaluate(element => {
    const parent = element.parentElement!;
    const box = element.getBoundingClientRect();
    const port = parent.getBoundingClientRect();
    const style = getComputedStyle(element);
    const ring = parseFloat(style.outlineWidth) + Math.max(0, parseFloat(style.outlineOffset));
    return element.matches(':focus-visible') && style.outlineStyle !== 'none' && ring >= 2
      && box.left - ring >= Math.max(0, port.left) - 1
      && box.right + ring <= Math.min(innerWidth, port.right) + 1
      && box.top - ring >= port.top - 1 && box.bottom + ring <= port.bottom + 1;
  }), { message: 'The complete focused tab and focus ring fit the real scrollport' }).toBe(true);
}

async function save(page: Page, info: TestInfo, name: string, selector: string) {
  const path = info.outputPath(`${name}.png`);
  await page.locator(selector).screenshot({ path, animations: 'disabled' });
  await info.attach(name, { path, contentType: 'image/png' });
}

for (const width of [320, 375, 390, 430]) {
  test(`mobile showcase strip reaches all seven categories by keyboard and native touch at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const root = page.locator('[data-showcase]');
    const row = root.getByRole('tablist', { name: 'Explore disciplines' });
    const tabs = row.getByRole('tab');
    await expect(tabs).toHaveCount(7);
    await expect(row).toHaveAttribute('aria-orientation', 'horizontal');
    await row.scrollIntoViewIfNeeded();
    expect(await row.evaluate(element => {
      const box = element.getBoundingClientRect();
      return getComputedStyle(element).overflowX === 'auto' && element.scrollWidth > element.clientWidth
        && box.left >= 0 && box.right <= innerWidth;
    })).toBe(true);
    await save(page, info, `${width}-strip-start`, '.showcase-selection');
    const states = [];
    await tabs.first().focus();
    await page.keyboard.press('Home');
    for (let index = 0; index < 7; index++) {
      const tab = tabs.nth(index);
      if (index > 0) await page.keyboard.press('ArrowRight');
      await focusInsideScrollport(tab);
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(root.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', (await tab.getAttribute('id'))!);
      expect(await tab.evaluate(element => {
        const box = element.getBoundingClientRect();
        const label = element.querySelector('span:not(.choice-number)')!;
        const range = document.createRange(); range.selectNodeContents(label);
        const text = range.getBoundingClientRect();
        return box.height >= 44 && text.left >= box.left && text.right <= box.right && text.top >= box.top && text.bottom <= box.bottom;
      })).toBe(true);
      states.push(await tab.evaluate(element => ({ id: element.id, scrollLeft: element.parentElement!.scrollLeft,
        left: element.getBoundingClientRect().left, right: element.getBoundingClientRect().right })));
    }
    expect(states.at(-1)!.scrollLeft).toBeGreaterThan(states[0]!.scrollLeft);
    await save(page, info, `${width}-strip-end-keyboard-focus`, '.showcase-selection');
    await page.keyboard.press('ArrowRight'); await focusInsideScrollport(tabs.first());
    await page.keyboard.press('End'); await focusInsideScrollport(tabs.last());
    await page.keyboard.press('Home'); await focusInsideScrollport(tabs.first());
    await expect.poll(() => row.evaluate(element => element.scrollLeft)).toBeLessThanOrEqual(1);

    const session = await page.context().newCDPSession(page);
    const initialY = await page.evaluate(() => scrollY);
    let swipes = 0;
    const touchStates = [];
    for (const tab of await tabs.all()) {
      const visible = () => tab.evaluate(element => {
        const box = element.getBoundingClientRect(); const port = element.parentElement!.getBoundingClientRect();
        return box.left >= port.left + 7 - 1 && box.right <= port.right - 7 + 1;
      });
      let attempts = 0;
      while (!await visible() && attempts < 7) {
        const box = await row.boundingBox();
        if (!box) throw new Error('Missing native tab scrollport');
        const distance = await tab.evaluate(element => element.getBoundingClientRect().right - element.parentElement!.getBoundingClientRect().right + 7);
        expect(distance, 'The next tab must be ahead of the touch scroll position').toBeGreaterThan(0);
        const position = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        expect(await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('.showcase-selection')), position)).toBe(true);
        const before = await row.evaluate(element => element.scrollLeft);
        // A small minimum clears the native touch slop near a tab's edge.
        await session.send('Input.synthesizeScrollGesture', { ...position, xDistance: -Math.min(210, Math.max(48, Math.ceil(distance))),
          yDistance: 0, gestureSourceType: 'touch', preventFling: true, speed: 600 });
        await expect.poll(() => row.evaluate(element => element.scrollLeft), { message: 'Native touch gesture scrolls the strip' }).toBeGreaterThan(before + 0.5);
        attempts++; swipes++;
      }
      // Check geometry before tap(), so Playwright cannot mask unreachable tabs
      // by automatically scrolling an offscreen target into view.
      expect(await visible(), 'Every category is reachable using native touch scrolling').toBe(true);
      await tab.tap();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(root.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', (await tab.getAttribute('id'))!);
      touchStates.push({ id: await tab.getAttribute('id'), scrollLeft: await row.evaluate(element => element.scrollLeft) });
    }
    expect(swipes).toBeGreaterThan(0);
    expect(Math.abs(await page.evaluate(() => scrollY) - initialY)).toBeLessThan(2);
    await session.detach();
    await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');
    await expect(root.getByRole('tabpanel').getByRole('heading', { name: 'Developer tools', exact: true })).toBeVisible();
    await root.getByRole('tabpanel').locator('img').evaluate(image => (image as HTMLImageElement).decode());
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && scrollX === 0)).toBe(true);
    expect(await clippedControls(page)).toEqual([]);
    await save(page, info, `${width}-last-category-selected`, '[data-showcase]');
    const report = await new AxeBuilder({ page }).include('[data-showcase]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    await info.attach(`${width}-accessibility`, { body: JSON.stringify(report), contentType: 'application/json' });
    expect(report.violations).toEqual([]);
    await info.attach(`${width}-scroll-and-focus-evidence`, { body: JSON.stringify({ width, states, touchStates, nativeTouchSwipes: swipes,
      scrollWidth: await row.evaluate(element => element.scrollWidth), clientWidth: await row.evaluate(element => element.clientWidth) }, null, 2), contentType: 'application/json' });
  });
}
