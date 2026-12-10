import { test, expect } from '@playwright/test';

test('Milestone 2 real draft showcase stays isolated and opens its existing product detail', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByText('LOCAL DRAFT PREVIEW', { exact: false })).toBeVisible();
  const root = page.locator('[data-showcase]');
  await expect(root).toHaveAttribute('data-mode', 'products');
  await expect(root.getByRole('tab')).toHaveCount(1);
  await expect(root.getByRole('tab')).toContainText('Catalog schema example');
  const panel = root.getByRole('tabpanel');
  await expect(panel.getByText('Draft preview', { exact: true })).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Structured content', exact: true })).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Publication controls', exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(panel.getByRole('link', { name: /^Buy on/ })).toHaveCount(0);
  const path = info.outputPath('isolated-draft-showcase.png');
  await root.screenshot({ path });
  await info.attach('isolated-draft-showcase-not-a-product-offering', { path, contentType: 'image/png' });
  await panel.getByRole('link', { name: 'Explore product' }).click();
  await expect(page).toHaveURL(/\/products\/schema-example\//);
  await expect(page.getByText('Illustrative development record. This is not a product offering.')).toBeVisible();
});
