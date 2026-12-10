import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { productSchema } from './lib/product-schema';

const products = defineCollection({
  loader: glob({
    pattern: '**/*.json',
    base: './src/data/products',
    generateId: ({ data }) => String(data.id),
  }),
  schema: productSchema,
});

export const collections = { products };
