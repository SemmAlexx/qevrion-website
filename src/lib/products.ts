import type { Product } from './product-schema';

export const isPublicProduct = (product: Product) => ['published', 'coming-soon'].includes(product.publicationStatus);

export function visibleProducts(products: Product[], preview = false): Product[] {
  const visible = products.filter((product) => isPublicProduct(product) || (preview && product.publicationStatus === 'draft'));
  const slugs = new Set<string>();
  for (const product of visible) {
    if (slugs.has(product.slug)) throw new Error(`Duplicate public product slug: ${product.slug}`);
    slugs.add(product.slug);
  }
  return visible.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function formatPrice(product: Product): string {
  if (!product.price) return 'Pricing to be announced';
  if (product.price.amount === 0) return 'Free';
  const price = new Intl.NumberFormat('en', { style: 'currency', currency: product.price.currency }).format(product.price.amount);
  const suffix = { 'one-time': 'one-time', monthly: '/ month', yearly: '/ year' }[product.price.billing];
  return `${price} ${suffix}`;
}

export function filterProducts(products: Product[], category = 'all', query = '', sort = 'featured'): Product[] {
  const search = query.trim().toLowerCase();
  const filtered = products.filter((product) =>
    (category === 'all' || product.category === category) &&
    `${product.name} ${product.tagline} ${product.description}`.toLowerCase().includes(search),
  );
  return [...filtered].sort((a, b) => sort === 'name'
    ? a.name.localeCompare(b.name)
    : Number(b.featured) - Number(a.featured) || a.order - b.order || a.name.localeCompare(b.name));
}
