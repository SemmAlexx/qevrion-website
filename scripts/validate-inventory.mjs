import { readdir, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function validateInventory(directory, publicDirectory) {
  const ids = new Set();
  const slugs = new Set();
  let count = 0;
  const walk = async (folder) => {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) { await walk(file); continue; }
      if (!entry.name.endsWith('.json')) continue;
      const product = JSON.parse(await readFile(file, 'utf8'));
      if (!product.id || !product.slug) throw new Error(`${file}: product ID and slug are required.`);
      if (ids.has(product.id)) throw new Error(`${file}: duplicate product ID ${product.id}`);
      if (slugs.has(product.slug)) throw new Error(`${file}: duplicate product slug ${product.slug}`);
      ids.add(product.id);
      slugs.add(product.slug);
      for (const screenshot of product.screenshots ?? []) {
        if (typeof screenshot.src !== 'string' || !/^\/images\/products\/[a-zA-Z0-9/_-]+\.(avif|webp|png|jpg)$/.test(screenshot.src)) throw new Error(`${file}: invalid screenshot path.`);
        try { await access(path.join(publicDirectory, screenshot.src)); }
        catch { throw new Error(`${file}: missing screenshot ${screenshot.src}`); }
      }
      count++;
    }
  };
  await walk(directory);
  return count;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const count = await validateInventory(path.resolve('src/data/products'), path.resolve('public'));
  console.log(`PASS: ${count} product records have unique IDs/slugs and resolvable screenshot files. Astro validates the full Zod schema during build.`);
}
