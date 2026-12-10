import { spawnSync } from 'node:child_process';
import { readFile, access } from 'node:fs/promises';

const env = { ...process.env, QEVRION_PREVIEW_DRAFTS: 'true', SITE_URL: '', ASTRO_TELEMETRY_DISABLED: '1' };
const built = spawnSync('npm', ['run', 'build'], { env, stdio: 'inherit' });
if (built.status !== 0) process.exit(built.status ?? 1);
const html = await readFile('.preview-dist/products/schema-example/index.html', 'utf8');
if (!html.includes('LOCAL DRAFT PREVIEW') || !html.includes('noindex, nofollow') || !html.includes('Illustrative development record')) throw new Error('Draft detail page is not clearly labeled or protected from indexing.');
if (/href="https:[^"]*\/buy/.test(html)) throw new Error('Draft preview contains a checkout link.');
try { await access('dist/products/schema-example/index.html'); throw new Error('Draft route exists in the production output.'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
console.log('PASS: isolated local draft detail build has a preview notice, noindex, and no checkout.');
const browser = spawnSync('npm', ['run', 'test:e2e:preview'], { env, stdio: 'inherit' });
process.exitCode = browser.status ?? 1;
