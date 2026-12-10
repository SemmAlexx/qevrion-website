import { test, expect } from '@playwright/test';

test('fullscreen mobile navigation traps focus, restores the page, and survives resizing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /^(Open|Close) navigation$/ });
  await toggle.click();
  const dialog = page.getByRole('dialog', { name: 'Site navigation' });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Products', exact: true })).toBeFocused();
  expect(await page.locator('main').evaluate(element => element instanceof HTMLElement && element.inert)).toBe(true);
  await dialog.getByRole('link', { name: 'Contact', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('link', { name: 'QEVRION homepage' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('link', { name: 'Contact', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(await page.locator('main').evaluate(element => element instanceof HTMLElement && element.inert)).toBe(false);
  expect(await page.locator('html').getAttribute('data-navigation-open')).toBeNull();
  await toggle.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  expect(await page.locator('main').evaluate(element => element instanceof HTMLElement && element.inert)).toBe(false);
});

test('cinematic hero has loaded artwork, an immediate headline and a usable primary action at every foundation width', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 375, 390, 430, 700, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('INTELLIGENCE BEYOND REALITY');
    const cta = page.getByRole('link', { name: 'Explore our products', exact: true });
    await expect(cta).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`).toBe(true);
    const artWidth = await page.locator('.hero-art').evaluate(element => element.getBoundingClientRect().width);
    expect(artWidth, `${width}px artwork must span the hero rather than inherit the old 520px cap`).toBeCloseTo(width, 0);
    const images = page.locator('.cinematic-hero img');
    await expect(images).toHaveCount(3);
    await expect.poll(() => images.evaluateAll(elements => elements.every(element => (element as HTMLImageElement).complete && (element as HTMLImageElement).naturalWidth > 0))).toBe(true);
    const clipped = await page.locator('.hero-copy h1, .hero-copy a, .scene-controls button').evaluateAll(elements => elements.filter(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.left < -1 || bounds.right > innerWidth + 1;
    }).map(element => element.textContent));
    expect(clipped, `${width}px clipped hero content`).toEqual([]);
    await expect(page.getByRole('button', { name: 'Explore in 3D' })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
  }
});
