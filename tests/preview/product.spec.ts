import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';

test('draft detail is explicit, usable, accessible, and has no checkout', async ({ page }) => {
  await page.goto('/products/schema-example/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Catalog schema example');
  await expect(page.getByText('LOCAL DRAFT PREVIEW', { exact: false })).toBeVisible();
  await expect(page.getByText('Illustrative development record. This is not a product offering.')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.getByRole('heading', { name: 'Structured content' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Buy on/ })).toHaveCount(0);
  const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(report.violations).toEqual([]);
});

test('a populated preview catalog filters actual records and opens their detail pages', async ({ page }) => {
  await page.goto('/products/');
  await expect(page.locator('[data-product]:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'AI & agents', exact: true }).click();
  await expect(page.locator('[data-product]:visible')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No matches in this orbit.' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Search products').fill('CATALOG');
  await expect(page.locator('[data-product]:visible')).toHaveCount(1);
  await page.getByLabel('Search products').fill('<script>alert(1)</script>');
  await expect(page.locator('[data-product]:visible')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('link', { name: /Catalog schema example/ }).click();
  await expect(page).toHaveURL(/\/products\/schema-example\//);
});

for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
  test(`draft product detail fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/products/schema-example/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole('heading', { name: 'Catalog schema example' })).toBeVisible();
    await mkdir('artifacts/verification-001/screenshots', { recursive: true });
    await page.screenshot({ path: `artifacts/verification-001/screenshots/draft-product-${width}.png`, fullPage: true });
  });
}
