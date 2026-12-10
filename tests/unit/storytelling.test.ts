import { describe, expect, it } from 'vitest';
import { clampProgress, storyProgress } from '../../src/lib/story-progress';
import { showcaseItems } from '../../src/lib/showcase';
import { productSchema } from '../../src/lib/product-schema';
import { categories } from '../../src/lib/categories';
import example from '../../src/data/products/schema-example.json';

const draft = productSchema.parse(example);
describe('showcase publication and truthful empty inventory', () => {
  it('offers real disciplines without creating substitute products', () => {
    const items = showcaseItems([draft]);
    expect(items).toHaveLength(7);
    expect(items.map(item => item.title)).toEqual(categories.map(category => category.name));
    expect(items.every(item => item.kind === 'discipline' && !item.price && !item.status)).toBe(true);
    expect(items.map(item => item.href)).toEqual(categories.map(category => `/products/?category=${category.id}`));
  });
  it('preserves real ordering, links, imagery, features and statuses', () => {
    const announced = productSchema.parse({ ...draft, id: 'fixture-announced', slug: 'fixture-announced', publicationStatus: 'coming-soon', order: 2 });
    const published = productSchema.parse({ ...draft, id: 'fixture-published', slug: 'fixture-published', publicationStatus: 'published', order: 1,
      screenshots: [{ src: '/images/products/fixture.webp', alt: 'Isolated test fixture screenshot', width: 800, height: 600 }],
      price: { amount: 20, currency: 'USD', billing: 'one-time' } });
    const items = showcaseItems([announced, draft, published, { ...draft, publicationStatus: 'archived' }]);
    expect(items.map(item => item.id)).toEqual(['product-fixture-published', 'product-fixture-announced']);
    expect(items[0]!.screenshot).toEqual(published.screenshots[0]);
    expect(items[0]!.features).toEqual(published.features);
    expect(items[0]!.href).toBe('/products/fixture-published/');
    expect(items[0]!.price).toBe('$20.00 one-time');
    expect(items[1]!.status).toBe('Coming soon');
    expect(items[1]!.price).toBe('Pricing to be announced');
  });
  it('allows the existing draft only in explicit preview', () => {
    expect(showcaseItems([draft], true)[0]!.status).toBe('Draft preview');
    expect(showcaseItems([draft], true)[0]!.id).toBe('product-schema-example');
  });
  it('does not bypass duplicate publication validation or mutate inventory', () => {
    const published = { ...draft, publicationStatus: 'published' as const };
    expect(() => showcaseItems([published, { ...published, id: 'conflict' }])).toThrow('Duplicate public product slug');
    const original = structuredClone([draft]);
    showcaseItems(original);
    expect(original).toEqual([draft]);
  });
});

describe('bounded natural-scroll passage', () => {
  it.each([NaN, Infinity, -Infinity])('rejects nonfinite progress %s', value => expect(clampProgress(value)).toBe(0));
  it('holds endpoints and moves monotonically through the real section', () => {
    const positions = [900, 0, -400, -1000, -2400];
    const progress = positions.map(top => storyProgress(top, 2400, 800, false));
    expect(progress[0]).toBe(0);
    expect(progress.at(-1)).toBe(1);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
  });
  it('finishes the shorter mobile visual passage without a desktop-length pin', () => {
    expect(storyProgress(900, 700, 844, true)).toBe(0);
    expect(storyProgress(-100, 700, 844, true)).toBe(1);
  });
  it.each([[0, 0, 800], [0, 800, 0], [NaN, 800, 800], [0, Infinity, 800]])('rejects invalid layout dimensions %#', (top, height, viewport) => {
    expect(storyProgress(top!, height!, viewport!, false)).toBe(0);
  });
});
