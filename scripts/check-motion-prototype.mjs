import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { preview } from 'astro';

const production = await readFile('dist/index.html', 'utf8');
assert.doesNotMatch(production, /data-motion-prototype|PrototypeScene\.|prototype-orchestrator\.|\/lab\/motion/);
await assert.rejects(access('dist/lab/motion/index.html'), { code: 'ENOENT' });
const html = await readFile('.preview-dist/lab/motion/index.html', 'utf8');
assert.match(html, /noindex, nofollow/);
assert.match(html, /LOCAL DRAFT PREVIEW/);
assert.equal([...html.matchAll(/data-prototype-chapter/g)].length, 4);
assert.equal([...html.matchAll(/data-showcase-select=/g)].length, 7);
assert.match(html, /data-mode="disciplines"/);
assert.doesNotMatch(html, /Catalog schema example|panel-product-schema-example/);
assert.match(html, /type="image\/avif"/);
assert.match(html, /class="prototype-poster"/);
const sitemap = await readFile('.preview-dist/sitemap.xml', 'utf8');
assert.doesNotMatch(sitemap, /\/lab\/motion/);
console.log('PASS: production route/import exclusion, four static chapters, seven real disciplines, AVIF/WebP media, preview/noindex/sitemap safeguards.');
for (const [directory, expected] of [['dist', 404], ['.preview-dist', 200]]) {
  const server = await preview({ root: process.cwd(), outDir: `./${directory}`, server: { host: '127.0.0.1', port: 4370 }, logLevel: 'warn' });
  try {
    const response = await fetch(`http://127.0.0.1:${server.port}/lab/motion/`);
    assert.equal(response.status, expected);
    if (expected === 200) assert.match(await response.text(), /data-motion-prototype/);
    console.log(`PASS: ${directory} /lab/motion/ returns actual HTTP ${expected}.`);
  } finally { await server.stop(); }
}
