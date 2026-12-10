import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { visibleProducts, filterProducts, formatPrice } from '../src/lib/products.ts';
import { categories } from '../src/lib/categories.ts';
import { resolveBuildSettings } from '../src/lib/build-settings.ts';

const example = JSON.parse(await readFile(new URL('../src/data/products/schema-example.json', import.meta.url), 'utf8'));
const product = { ...example, publicationStatus: 'published', name: 'Alpha tool', order: 2 };

test('committed example is a draft without checkout or invented prices', () => {
  assert.equal(example.publicationStatus, 'draft');
  assert.deepEqual(example.purchaseProviders, []);
  assert.equal(example.price, undefined);
  assert.deepEqual(visibleProducts([example]), []);
});
test('real publication function excludes draft and archived products', () => {
  assert.deepEqual(visibleProducts([example, { ...product, publicationStatus: 'archived' }, product]), [product]);
});
test('preview includes draft records but excludes archived records', () => {
  assert.deepEqual(visibleProducts([example, { ...product, publicationStatus: 'archived' }], true), [example]);
});
test('duplicate visible slugs stop route generation', () => {
  assert.throws(() => visibleProducts([product, { ...product, id: 'another' }]), /Duplicate public product slug/);
});
test('catalog filters, safe search, and deterministic sorting use real product logic', () => {
  const beta = { ...product, id: 'beta', slug: 'beta', name: 'Beta tool', category: 'ai', featured: true };
  assert.deepEqual(filterProducts([product, beta], 'ai', '  BETA  '), [beta]);
  assert.deepEqual(filterProducts([product], 'all', '<script>'), []);
  assert.equal(filterProducts([product, beta])[0], beta);
  assert.equal(filterProducts([product, beta], 'all', '', 'name')[0], product);
});
test('pricing distinguishes missing prices, free products, and billing periods', () => {
  assert.equal(formatPrice(example), 'Pricing to be announced');
  assert.equal(formatPrice({ ...product, price: { amount: 0, currency: 'USD', billing: 'one-time' } }), 'Free');
  assert.equal(formatPrice({ ...product, price: { amount: 12, currency: 'USD', billing: 'monthly' } }), '$12.00 / month');
});
test('all seven categories have unique navigation keys', () => {
  assert.equal(categories.length, 7);
  assert.equal(new Set(categories.map((category) => category.id)).size, 7);
});
test('normal build output is separate from draft preview output', () => {
  assert.equal(resolveBuildSettings({}).outDir, './dist');
  assert.equal(resolveBuildSettings({ QEVRION_PREVIEW_DRAFTS: 'true' }).outDir, './.preview-dist');
  assert.notEqual(resolveBuildSettings({}).cacheDir, resolveBuildSettings({ QEVRION_PREVIEW_DRAFTS: 'true' }).cacheDir);
});
test('a draft preview cannot be built against a public origin', () => {
  assert.throws(() => resolveBuildSettings({ SITE_URL: 'https://example.com', QEVRION_PREVIEW_DRAFTS: 'true' }), /Draft preview/);
});
test('public origin validation rejects insecure URLs, credentials, and paths', () => {
  for (const SITE_URL of ['http://example.com', 'https://user:pass@example.com', 'https://example.com/path', 'https://example.com/?key=secret', 'https://example.com/#fragment']) {
    assert.throws(() => resolveBuildSettings({ SITE_URL }), /bare HTTPS origin/);
  }
  assert.equal(resolveBuildSettings({ SITE_URL: 'https://example.com' }).site, 'https://example.com');
});
test('required page source files exist', async () => {
  const pages = await readdir(new URL('../src/pages/', import.meta.url));
  for (const page of ['index.astro', 'about.astro', 'contact.astro', 'privacy.astro', 'terms.astro', 'refunds.astro', '404.astro', 'products']) assert.ok(pages.includes(page), page);
});
test('container deployment stays on a loopback-only isolated port', async () => {
  const compose = await readFile(new URL('../compose.yaml', import.meta.url), 'utf8');
  assert.match(compose, /127\.0\.0\.1:\$\{QEVRION_PORT:-8090\}:8080/);
  assert.match(compose, /read_only: true/);
  assert.match(compose, /no-new-privileges:true/);
  assert.doesNotMatch(compose, /privileged: true|network_mode: host|\/var\/run\/docker\.sock/);
});
