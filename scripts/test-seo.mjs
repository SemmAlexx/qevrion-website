import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build, preview } from 'astro';
import { writeSecurityHeaders } from './build-headers.mjs';

// Reserved-domain fixture only: never change SITE_URL or the deployable dist.
const directory = 'artifacts/seo-performance';
const outDir = `./${directory}/seo-fixture`;
const fixtureSite = 'https://seo-fixture.example/';
const paths = ['/', '/products/', '/about/', '/contact/'];
const results = [];
await mkdir(directory, { recursive: true });
await build({ site: fixtureSite, outDir, cacheDir: `./${directory}/seo-cache`, logLevel: 'error' });
await writeSecurityHeaders(outDir);
const server = await preview({ site: fixtureSite, outDir, server: { host: '127.0.0.1', port: 4356 }, logLevel: 'error' });
const origin = `http://127.0.0.1:${server.port}`;
try {
  const securityHeaders = await readFile(`${outDir}/security-headers.conf`, 'utf8');
  const titles = new Set();
  const descriptions = new Set();
  for (const path of paths) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 200);
    const html = await response.text();
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && description, path);
    assert.ok(!titles.has(title), `Duplicate title: ${path}`);
    assert.ok(!descriptions.has(description), `Duplicate description: ${path}`);
    titles.add(title); descriptions.add(description);
    const canonical = new URL(path, fixtureSite).href;
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`), path);
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`), path);
    for (const tag of ['og:title', 'og:description', 'og:site_name', 'og:type', 'twitter:card', 'twitter:title', 'twitter:description']) assert.ok(html.includes(`="${tag}"`), `${path}: ${tag}`);
    assert.ok(!html.includes('noindex'), path);
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(json, `${path}: missing JSON-LD`);
    const schema = JSON.parse(json);
    assert.ok(securityHeaders.includes(`'sha256-${createHash('sha256').update(json).digest('base64')}'`), `${path}: missing JSON-LD CSP hash`);
    assert.equal(schema['@context'], 'https://schema.org');
    assert.equal(schema['@graph'][1].url, canonical);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
    assert.equal([...html.matchAll(/<main\b/g)].length, 1);
    assert.ok(html.includes('width=device-width, initial-scale=1'));
    results.push({ path, status: 'PASS', title, description, canonical });
  }
  for (const path of ['/privacy/', '/terms/', '/refunds/', '/404.html']) {
    const html = await (await fetch(new URL(path, origin))).text();
    assert.ok(html.includes('noindex, nofollow'), path);
    assert.ok(!html.includes('application/ld+json'), path);
  }
  const sitemapResponse = await fetch(new URL('/sitemap.xml', origin));
  assert.equal(sitemapResponse.status, 200);
  assert.match(sitemapResponse.headers.get('content-type'), /xml/);
  const sitemap = await sitemapResponse.text();
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]).sort(), paths.map(path => new URL(path, fixtureSite).href).sort());
  const robots = await (await fetch(new URL('/robots.txt', origin))).text();
  assert.match(robots, /^Allow: \/$/m);
  assert.ok(robots.includes(`Sitemap: ${fixtureSite}sitemap.xml`));
  assert.equal((await fetch(new URL('/missing-page/', origin))).status, 404);
  assert.equal((await fetch(new URL('/products/schema-example/', origin))).status, 404);
  const productionHome = await readFile('dist/index.html', 'utf8');
  assert.ok(!productionHome.includes(fixtureSite), 'Fixture origin leaked into deployable output');
  await writeFile(`${directory}/seo-fixture-results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), fixtureOnly: true, site: fixtureSite, results, noindexExclusions: ['privacy', 'terms', 'refunds', '404'], sitemapUrls: paths.length, negativeRoutes: 2 }, null, 2) + '\n');
  console.log('PASS: four configured-origin fixture pages, social metadata, JSON-LD, sitemap, robots, noindex exclusions and negative routes. Deployable dist unchanged.');
} finally {
  await server.stop();
}
