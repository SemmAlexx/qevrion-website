import { describe, expect, it } from 'vitest';
import { productSchema, httpsUrl } from '../../src/lib/product-schema';
import { visibleProducts, isPublicProduct, filterProducts, formatPrice } from '../../src/lib/products';
import { categories } from '../../src/lib/categories';
import example from '../../src/data/products/schema-example.json';

const draft = productSchema.parse(example);
const published = { ...draft, id: 'published', slug: 'published', name: 'Alpha tool', publicationStatus: 'published' as const };

describe('publication boundaries', () => {
  it('never includes the example record in a public build', () => {
    expect(isPublicProduct(draft)).toBe(false);
    expect(visibleProducts([draft])).toEqual([]);
  });
  it('includes only published and explicitly announced products', () => {
    const comingSoon = { ...draft, slug: 'future', publicationStatus: 'coming-soon' as const };
    const archived = { ...draft, slug: 'retired', publicationStatus: 'archived' as const };
    expect(visibleProducts([draft, archived, published, comingSoon])).toHaveLength(2);
  });
  it('can preview drafts without exposing archived products', () => {
    expect(visibleProducts([draft, { ...draft, publicationStatus: 'archived' }], true)).toEqual([draft]);
  });
  it('fails a build on conflicting visible slugs', () => {
    expect(() => visibleProducts([published, { ...published, id: 'different' }])).toThrow('Duplicate public product slug');
  });
});

describe('content validation and checkout safety', () => {
  it('validates the committed example', () => expect(productSchema.safeParse(example).success).toBe(true));
  it.each(['javascript:alert(1)', 'http://checkout.example.com', 'data:text/html,hello', 'https://user:password@example.com', '//checkout.example.com', '', 'not a URL', 'https://', 'https://[invalid'])('rejects unsafe URL %s', (url) => expect(httpsUrl.safeParse(url).success).toBe(false));
  it('allows an explicit HTTPS marketplace URL', () => expect(httpsUrl.parse('https://checkout.example.com/buy/approved')).toContain('https://'));
  it.each(['wrong-category', '', 'AI'])('rejects unrecognized category %s', (category) => expect(productSchema.safeParse({ ...example, category }).success).toBe(false));
  it.each(['../../private', 'Product Name', 'Capitalized', 'one/two'])('rejects unsafe slug %s', (slug) => expect(productSchema.safeParse({ ...example, slug }).success).toBe(false));
  it('requires a verified price and version before enabling checkout', () => {
    const provider = { id: 'market', name: 'Marketplace', type: 'marketplace', url: 'https://market.example.com/product' };
    expect(productSchema.safeParse({ ...published, purchaseProviders: [provider] }).success).toBe(false);
    expect(productSchema.safeParse({ ...published, price: { amount: 15, currency: 'USD', billing: 'one-time' }, purchaseProviders: [provider] }).success).toBe(true);
    expect(productSchema.safeParse({ ...published, version: undefined, price: { amount: 15, currency: 'USD', billing: 'one-time' }, purchaseProviders: [provider] }).success).toBe(false);
  });
  it('does not allow a coming-soon or draft product to offer checkout', () => {
    expect(productSchema.safeParse({ ...draft, price: { amount: 10, currency: 'USD', billing: 'one-time' }, purchaseProviders: [{ id: 'market', name: 'Marketplace', type: 'marketplace', url: 'https://market.example.com/product' }] }).success).toBe(false);
  });
  it('rejects negative prices and arbitrary currencies', () => {
    expect(productSchema.safeParse({ ...published, price: { amount: -1, currency: 'USD', billing: 'one-time' } }).success).toBe(false);
    expect(productSchema.safeParse({ ...published, price: { amount: 10, currency: 'XYZ', billing: 'one-time' } }).success).toBe(false);
  });
  it.each([NaN, Infinity, -Infinity])('rejects non-finite price %s', (amount) => {
    expect(productSchema.safeParse({ ...published, price: { amount, currency: 'USD', billing: 'one-time' } }).success).toBe(false);
  });
  it('rejects duplicate purchase provider identifiers', () => {
    const provider = { id: 'market', name: 'Marketplace', type: 'marketplace', url: 'https://market.example.com/product' };
    expect(productSchema.safeParse({ ...published, price: { amount: 1, currency: 'USD', billing: 'one-time' }, purchaseProviders: [provider, provider] }).success).toBe(false);
  });
  it('requires descriptive alt text and local image paths', () => {
    expect(productSchema.safeParse({ ...example, screenshots: [{ src: 'https://unknown.example/track.png', alt: 'image', width: 400, height: 300 }] }).success).toBe(false);
    expect(productSchema.safeParse({ ...example, screenshots: [{ src: '/images/products/../../secret.png', alt: 'A descriptive product screenshot', width: 400, height: 300 }] }).success).toBe(false);
  });
});

describe('catalog discovery and pricing', () => {
  const beta = { ...published, id: 'beta', slug: 'beta', name: 'Beta automation', category: 'automation' as const, featured: true };
  it('filters by category and case-insensitive trimmed query', () => {
    expect(filterProducts([published, beta], 'automation', '  BETA ')).toEqual([beta]);
    expect(filterProducts([published, beta], 'ai')).toEqual([]);
  });
  it('sorts featured products first or by name when requested', () => {
    expect(filterProducts([published, beta])[0]).toEqual(beta);
    expect(filterProducts([published, beta], 'all', '', 'name')[0]).toEqual(published);
  });
  it('treats malicious search strings as plain text', () => expect(filterProducts([published], 'all', '<img onerror=alert(1)>')).toEqual([]));
  it('does not mutate the source array', () => {
    const source = [published, beta];
    filterProducts(source);
    expect(source[0]).toEqual(published);
  });
  it('does not fabricate an unavailable price', () => expect(formatPrice(draft)).toBe('Pricing to be announced'));
  it('formats a real configured price', () => expect(formatPrice({ ...published, price: { amount: 12.5, currency: 'USD', billing: 'monthly' } })).toBe('$12.50 / month'));
  it('handles free pricing explicitly', () => expect(formatPrice({ ...published, price: { amount: 0, currency: 'EUR', billing: 'one-time' } })).toBe('Free'));
  it('has seven unique navigable categories', () => expect(new Set(categories.map((category) => category.id)).size).toBe(7));
});
