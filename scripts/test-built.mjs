import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { preview } from 'astro';

// HTTP/build checks complement browser tests; they never establish visual or a11y results.
const directory = 'artifacts/verification-001';
await mkdir(directory, { recursive: true });
const server = await preview({ server: { host: '127.0.0.1', port: 4345 }, logLevel: 'warn' });
const origin = `http://127.0.0.1:${server.port}`;
const results = [];
const documents = new Map();
const check = async (name, run) => {
  try {
    const detail = await run();
    results.push({ name, status: 'PASS', detail });
    console.log(`PASS: ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', detail: String(error) });
    console.error(`FAIL: ${name}: ${error}`);
    process.exitCode = 1;
  }
};

try {
  await check('production routes and custom 404', async () => {
    const routes = ['/', '/products/', '/about/', '/contact/', '/privacy/', '/terms/', '/refunds/', '/404.html'];
    for (const route of routes) {
      const response = await fetch(new URL(route, origin));
      assert.equal(response.status, 200, route);
      assert.match(response.headers.get('content-type') ?? '', /text\/html/, route);
      const html = await response.text();
      assert.equal([...html.matchAll(/<main\b/g)].length, 1, route);
      assert.equal([...html.matchAll(/<h1\b/g)].length, 1, route);
      documents.set(route, html);
    }
    for (const route of ['/not-a-real-route/', '/products/schema-example/', '/products/%3Cscript%3E/']) {
      const response = await fetch(new URL(route, origin));
      assert.equal(response.status, 404, route);
      assert.match(await response.text(), /Back to homepage/, route);
    }
    return { routes, negativeRoutes: 3 };
  });

  await check('internal links, fragment targets, stylesheets, scripts, favicon and image URLs', async () => {
    const references = new Set();
    let imageElements = 0;
    for (const [route, html] of documents) {
      imageElements += [...html.matchAll(/<img\b/g)].length;
      for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
        const url = new URL(match[1].replaceAll('&amp;', '&'), new URL(route, origin));
        if (url.origin === origin) references.add(url.href);
      }
    }
    for (const reference of references) {
      const url = new URL(reference);
      const response = await fetch(url);
      assert.ok(response.ok, `${url.pathname}: ${response.status}`);
      if (url.hash) {
        const html = await response.text();
        const id = decodeURIComponent(url.hash.slice(1));
        assert.ok(html.includes(`id="${id}"`), `${url.pathname}: missing #${id}`);
      }
    }
    return { uniqueInternalReferences: references.size, imageElements, limitation: 'HTTP resolution only; browser image decoding and geometry require Playwright.' };
  });

  await check('draft and checkout isolation in production HTML', async () => {
    const catalog = documents.get('/products/');
    assert.ok(catalog);
    const publicProductCount = [...catalog.matchAll(/\sdata-product(?=[\s=>])/g)].length;
    assert.equal(publicProductCount, 0, 'Current verified inventory has no public product cards.');
    for (const [route, html] of documents) {
      assert.ok(!html.includes('LOCAL DRAFT PREVIEW'), route);
      assert.ok(!html.includes('Catalog schema example'), route);
      assert.ok(!html.includes('Buy on '), route);
    }
    const draft = await readFile('.preview-dist/products/schema-example/index.html', 'utf8');
    assert.match(draft, /LOCAL DRAFT PREVIEW/);
    assert.match(draft, /noindex, nofollow/);
    assert.match(draft, /Illustrative development record/);
    assert.ok(!draft.includes('Buy on '));
    return { publicProductCount, draftCheckoutLinks: 0, previewBuild: '.preview-dist' };
  });

  await check('critical styles and mobile navigation initialize before main content', async () => {
    for (const [route, html] of documents) {
      const head = html.slice(0, html.indexOf('</head>'));
      assert.ok(!/<link\b[^>]*rel="stylesheet"/.test(html), `${route}: blocking CSS request`);
      assert.match(head, /<style\b[^>]*>[\s\S]*?\.hero\s*\{/, `${route}: missing inline design rules`);
      const controller = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
        .find(match => match[2].includes('primary-navigation'));
      assert.ok(controller, `${route}: missing navigation controller`);
      // is:inline scripts bypass TypeScript/Vite transformation.
      new Script(controller[2], { filename: `${route}:navigation` });
      assert.ok(!/\b(?:type|src|defer|async)\s*(?:=|\s|$)/i.test(controller[1]), `${route}: navigation initialization is deferred`);
      assert.ok(controller.index + controller[0].length <= html.indexOf('<main'), `${route}: navigation runs after main is parsed`);
    }
    return { routes: documents.size, blockingStylesheets: 0, navigation: 'synchronous before main; no-JS links retained' };
  });

  await check('source and secret paths are not served', async () => {
    const paths = ['/.env', '/.env.local', '/package.json', '/package-lock.json', '/src/lib/site.ts', '/.git/config', '/node_modules/astro/package.json'];
    for (const path of paths) assert.equal((await fetch(new URL(path, origin))).status, 404, path);
    return { paths };
  });

  await check('generated CSP covers all built inline scripts', async () => {
    const config = await readFile('dist/security-headers.conf', 'utf8');
    let scripts = 0;
    for (const [route, html] of documents) {
      for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (/\bsrc\s*=/.test(match[1]) || !match[2].trim()) continue;
        const hash = createHash('sha256').update(match[2]).digest('base64');
        assert.ok(config.includes(`'sha256-${hash}'`), `${route}: missing CSP hash`);
        scripts++;
      }
      assert.ok(!/\son(?:click|error|load)\s*=/i.test(html), `${route}: inline event handler`);
    }
    const scriptPolicy = config.match(/script-src[^;]+/)?.[0];
    assert.ok(scriptPolicy);
    assert.ok(!scriptPolicy.includes('unsafe-inline'));
    assert.ok(!scriptPolicy.includes('unsafe-eval'));
    for (const directive of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'none'", 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']) assert.ok(config.includes(directive), directive);
    return { checkedInlineScriptOccurrences: scripts, limitation: 'Generated config only. Astro preview does not enforce the deployment headers.' };
  });

  await check('robots and preview response headers recorded', async () => {
    const robots = await fetch(new URL('/robots.txt', origin));
    assert.equal(robots.status, 200);
    const body = await robots.text();
    assert.match(body, /^User-agent: \*/);
    const home = documents.get('/');
    assert.ok(home);
    const hasCanonical = /<link\b[^>]*rel="canonical"/.test(home);
    if (hasCanonical) assert.match(body, /^Allow: \/$/m);
    else {
      assert.match(body, /^Disallow: \/$/m);
      for (const [route, html] of documents) assert.match(html, /<meta\b[^>]*name="robots"[^>]*content="noindex, nofollow"/, route);
    }
    const response = await fetch(origin);
    return { robots: body, hasCanonical, headers: Object.fromEntries(response.headers), limitation: 'Indexing controls checked against built metadata; deployed TLS/security headers not verified.' };
  });
} finally {
  await server.stop();
  await writeFile(`${directory}/built-http.json`, JSON.stringify({ generatedAt: new Date().toISOString(), origin, results }, null, 2) + '\n');
}
