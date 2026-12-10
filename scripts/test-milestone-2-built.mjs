import assert from 'node:assert/strict';
import { access, readFile, writeFile } from 'node:fs/promises';

const home = await readFile('dist/index.html', 'utf8');
const preview = await readFile('.preview-dist/index.html', 'utf8');
const results = [];
const check = (name, assertion) => { assertion(); results.push({ name, status: 'PASS' }); console.log(`PASS: ${name}`); };
check('static story and seven real disciplines exist before any client animation', () => {
  assert.match(home, /Beyond the surface\./);
  assert.match(home, /Into possibility\./);
  assert.equal([...home.matchAll(/data-story-chapter/g)].length, 3);
  assert.equal([...home.matchAll(/data-showcase-select=/g)].length, 7);
  assert.equal([...home.matchAll(/data-showcase-panel=/g)].length, 7);
  assert.match(home, /data-mode="disciplines"/);
  assert.ok(!home.includes('Catalog schema example'));
});
check('noncritical media has dimensions and lazy loading; scene is not a static script dependency', () => {
  const story = home.match(/<section id="universe"[\s\S]*?<\/section>/)?.[0];
  const showcase = home.match(/<section id="showcase"[\s\S]*?<\/section>/)?.[0];
  assert.ok(story && showcase);
  for (const tag of `${story}${showcase}`.matchAll(/<img\b[^>]*>/g)) {
    assert.match(tag[0], /\bwidth="\d+"/);
    assert.match(tag[0], /\bheight="\d+"/);
    assert.match(tag[0], /\bloading="lazy"/);
  }
  assert.ok(!/(?:src|href)="[^"]*StoryScene\./.test(home));
});
check('real existing draft renders the product branch only in protected preview', () => {
  assert.match(preview, /LOCAL DRAFT PREVIEW/);
  assert.match(preview, /noindex, nofollow/);
  assert.match(preview, /data-mode="products"/);
  assert.equal([...preview.matchAll(/data-showcase-panel=/g)].length, 1);
  assert.match(preview, /panel-product-schema-example/);
  assert.match(preview, /Structured content/);
  assert.match(preview, /Publication controls/);
  assert.match(preview, /Draft preview/);
  assert.ok(!preview.includes('Buy on '));
});
await assert.rejects(access('dist/products/schema-example/index.html'), { code: 'ENOENT' });
results.push({ name: 'draft product route remains absent from production', status: 'PASS' });
console.log('PASS: draft product route remains absent from production');
await writeFile('artifacts/milestone-2/ssr-results.json', JSON.stringify({ generatedAt: new Date().toISOString(), results, limitation: 'Built HTML only; browser interactions and visual appearance remain separate checks.' }, null, 2)+'\n');
