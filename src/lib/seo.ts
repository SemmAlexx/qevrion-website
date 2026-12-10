import type { Product } from './product-schema';

export const indexablePages = ['/', '/products/', '/about/', '/contact/'] as const;
export type StructuredData = Record<string, unknown>;

export function pageStructuredData(title: string, description: string, url: URL, site: URL): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': new URL('/#website', site).href, name: 'QEVRION', url: site.href },
      { '@type': 'WebPage', '@id': `${url.href}#webpage`, url: url.href, name: title, description, inLanguage: 'en', isPartOf: { '@id': new URL('/#website', site).href } },
    ],
  };
}

export function productStructuredData(product: Product, url: URL): StructuredData | undefined {
  if (product.publicationStatus !== 'published') return undefined;
  const platforms = product.platforms.filter(platform => platform !== 'Web');
  return {
    '@context': 'https://schema.org',
    '@type': product.platforms.length === 1 && product.platforms[0] === 'Web' ? 'WebApplication' : 'SoftwareApplication',
    name: product.name,
    description: product.description,
    url: url.href,
    ...(product.version ? { softwareVersion: product.version } : {}),
    ...(platforms.length ? { operatingSystem: platforms.join(', ') } : {}),
    ...(product.screenshots.length ? { screenshot: product.screenshots.map(image => new URL(image.src, url).href) } : {}),
    ...(product.price && product.purchaseProviders.length ? {
      offers: {
        '@type': 'Offer',
        price: product.price.amount,
        priceCurrency: product.price.currency,
        url: product.purchaseProviders[0]!.url,
        description: product.price.billing === 'one-time' ? 'One-time price.' : `Billed ${product.price.billing}.`,
      },
    } : {}),
  };
}

export function serializeJsonLd(data: StructuredData): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function sitemapXml(site: URL | undefined, publishedSlugs: string[], drafts = false): string {
  const paths = site && !drafts ? [...indexablePages, ...publishedSlugs.map(slug => `/products/${slug}/`)] : [];
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${escape(new URL(path, site).href)}</loc></url>`).join('')}</urlset>\n`;
}
