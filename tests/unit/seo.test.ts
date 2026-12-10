import { describe, expect, it } from 'vitest';
import { pageStructuredData, productStructuredData, serializeJsonLd, sitemapXml } from '../../src/lib/seo';
import { productSchema } from '../../src/lib/product-schema';
import example from '../../src/data/products/schema-example.json';

const site = new URL('https://seo-fixture.example/');
const draft = productSchema.parse(example);

describe('truthful structured metadata', () => {
  it('describes the existing website and page without inventing organization details', () => {
    const data = pageStructuredData('Existing page', 'Existing description', new URL('/about/', site), site);
    const graph = data['@graph'] as Record<string, unknown>[];
    expect(graph.map(item => item['@type'])).toEqual(['WebSite', 'WebPage']);
    expect(graph[1]?.url).toBe('https://seo-fixture.example/about/');
    expect(serializeJsonLd(data)).not.toMatch(/aggregateRating|review|address|telephone/);
  });
  it('escapes script termination while preserving data through JSON parsing', () => {
    const data = { name: '</script><script>alert(1)</script>\u2028\u2029' };
    const serialized = serializeJsonLd(data);
    expect(serialized).not.toContain('<');
    expect(serialized).not.toContain('\u2028');
    expect(JSON.parse(serialized)).toEqual(data);
  });
  it.each(['draft', 'coming-soon', 'archived'] as const)('omits nonpublished %s application markup', publicationStatus => {
    expect(productStructuredData({ ...draft, publicationStatus }, new URL('/products/example/', site))).toBeUndefined();
  });
  it('does not invent an offer, operating system, review or rating for a published web record', () => {
    const data = productStructuredData({ ...draft, publicationStatus: 'published' }, new URL('/products/example/', site))!;
    expect(data['@type']).toBe('WebApplication');
    expect(data).not.toHaveProperty('operatingSystem');
    expect(data).not.toHaveProperty('offers');
    expect(data).not.toHaveProperty('aggregateRating');
  });
  it('uses only configured price, billing and provider fields in an offer', () => {
    const data = productStructuredData({ ...draft, publicationStatus: 'published', price: { amount: 15, currency: 'EUR', billing: 'monthly' }, purchaseProviders: [{ id: 'fixture', name: 'Test provider', type: 'direct', url: 'https://checkout.example.test/buy' }] }, new URL('/products/example/', site))!;
    expect(data.offers).toEqual({ '@type': 'Offer', price: 15, priceCurrency: 'EUR', url: 'https://checkout.example.test/buy', description: 'Billed monthly.' });
  });
});

describe('sitemap indexing boundaries', () => {
  it('lists only canonical core pages and explicitly supplied published slugs', () => {
    const xml = sitemapXml(site, ['verified-fixture']);
    expect(xml.match(/<loc>/g)).toHaveLength(5);
    expect(xml).toContain('<loc>https://seo-fixture.example/products/verified-fixture/</loc>');
    expect(xml).not.toMatch(/privacy|refunds|terms|404|lastmod/);
  });
  it('publishes no URLs for an unconfigured origin or draft preview', () => {
    expect(sitemapXml(undefined, ['example'])).not.toContain('<loc>');
    expect(sitemapXml(site, ['example'], true)).not.toContain('<loc>');
  });
  it('XML-escapes URLs rather than injecting markup', () => {
    expect(sitemapXml(site, ['one&two'])).toContain('one&amp;two');
  });
});
