import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { writeSecurityHeaders } from '../scripts/build-headers.mjs';

test('CSP hashes built inline scripts and never enables inline or eval scripts', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'qevrion-headers-'));
  try {
    const script = 'console.log("test");';
    await writeFile(path.join(directory, 'index.html'), `<script type="module">${script}</script><script src="/app.js"></script>`);
    await writeSecurityHeaders(directory);
    const headers = await readFile(path.join(directory, 'security-headers.conf'), 'utf8');
    const hash = createHash('sha256').update(script).digest('base64');
    assert.ok(headers.includes(`'sha256-${hash}'`));
    assert.ok(headers.includes("frame-ancestors 'none'"));
    assert.ok(headers.includes('X-Content-Type-Options "nosniff"'));
    const scripts = headers.match(/script-src[^;]+/)[0];
    assert.ok(!scripts.includes('unsafe-inline'));
    assert.ok(!scripts.includes('unsafe-eval'));
  } finally { await rm(directory, { recursive: true }); }
});
