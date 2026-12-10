import { z } from 'astro/zod';
import { categoryIds } from './categories';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase words separated by hyphens.');
export const httpsUrl = z.url().refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}, 'An HTTPS URL without credentials is required.');

const screenshot = z.object({
  src: z.string().regex(/^\/images\/products\/[a-zA-Z0-9/_-]+\.(avif|webp|png|jpg)$/, 'Use a local product image.'),
  alt: z.string().min(10).max(200),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const productSchema = z.object({
  id: slug,
  slug,
  name: z.string().min(2).max(80),
  tagline: z.string().min(10).max(100),
  description: z.string().min(30).max(3000),
  category: z.enum(categoryIds),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/).optional(),
  platforms: z.array(z.enum(['Web', 'Windows', 'macOS', 'Linux', 'iOS', 'Android'])).min(1),
  features: z.array(z.object({ title: z.string().min(3).max(80), description: z.string().min(10).max(500) })).min(1).max(20),
  screenshots: z.array(screenshot).default([]),
  price: z.object({
    amount: z.number().nonnegative(),
    currency: z.enum(['USD', 'EUR', 'GBP', 'UAH']),
    billing: z.enum(['one-time', 'monthly', 'yearly']),
  }).optional(),
  purchaseProviders: z.array(z.object({
    id: slug,
    name: z.string().min(2).max(80),
    type: z.enum(['lemon-squeezy', 'marketplace', 'direct']),
    url: httpsUrl,
  })).default([]),
  documentation: httpsUrl.optional(),
  publicationStatus: z.enum(['draft', 'coming-soon', 'published', 'archived']),
  featured: z.boolean().default(false),
  order: z.number().int().nonnegative().default(100),
  seo: z.object({ title: z.string().min(10).max(70), description: z.string().min(30).max(160) }),
}).superRefine((product, ctx) => {
  if (product.purchaseProviders.length > 0 && product.publicationStatus !== 'published') {
    ctx.addIssue({ code: 'custom', path: ['purchaseProviders'], message: 'Only published products may offer checkout.' });
  }
  if (product.purchaseProviders.length > 0 && (!product.price || !product.version)) {
    ctx.addIssue({ code: 'custom', path: ['price'], message: 'Checkout requires a verified price and version.' });
  }
  if (new Set(product.purchaseProviders.map((provider) => provider.id)).size !== product.purchaseProviders.length) {
    ctx.addIssue({ code: 'custom', path: ['purchaseProviders'], message: 'Provider IDs must be unique.' });
  }
});

export type Product = z.infer<typeof productSchema>;
