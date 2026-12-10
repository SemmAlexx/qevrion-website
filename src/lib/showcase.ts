import { categories, getCategory, type CategoryId } from './categories';
import type { Product } from './product-schema';
import { formatPrice, visibleProducts } from './products';

export interface ShowcaseItem {
  id: string;
  kind: 'product' | 'discipline';
  category: CategoryId;
  title: string;
  label: string;
  description: string;
  href: string;
  action: string;
  features: Product['features'];
  screenshot?: Product['screenshots'][number];
  price?: string;
  status?: string;
}

// The existing publication boundary remains the only source of product truth.
// Empty inventory offers real category navigation, never substitute products.
export function showcaseItems(products: Product[], preview = false): ShowcaseItem[] {
  const visible = visibleProducts(products, preview);
  if (!visible.length) return categories.map(category => ({
    id: `discipline-${category.id}`, kind: 'discipline', category: category.id,
    title: category.name, label: category.short, description: category.description,
    href: `/products/?category=${category.id}`, action: 'Explore this discipline', features: [],
  }));
  return visible.map(product => ({
    id: `product-${product.slug}`, kind: 'product', category: product.category,
    title: product.name, label: getCategory(product.category).name,
    description: product.tagline, href: `/products/${product.slug}/`, action: 'Explore product',
    features: product.features.slice(0, 3), screenshot: product.screenshots[0],
    price: formatPrice(product),
    status: product.publicationStatus === 'coming-soon' ? 'Coming soon' : product.publicationStatus === 'draft' ? 'Draft preview' : 'Published',
  }));
}
