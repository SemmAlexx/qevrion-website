import { access, readFile } from 'node:fs/promises';
try { process.loadEnvFile('.env'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const failures = [];
try { await access('package-lock.json'); } catch { failures.push('Missing package-lock.json: resolve dependencies with npm install, review, and commit the lockfile.'); }
if (!process.env.SITE_URL) failures.push('SITE_URL is not configured.');
if (!process.env.PUBLIC_CONTACT_EMAIL) failures.push('PUBLIC_CONTACT_EMAIL is not configured with a verified mailbox.');
if (process.env.QEVRION_PREVIEW_DRAFTS === 'true') failures.push('Draft preview is enabled.');
for (const page of ['privacy', 'terms', 'refunds']) {
  const source = await readFile(`src/pages/${page}.astro`, 'utf8');
  if (/not yet|not been|being prepared/i.test(source)) failures.push(`${page}: approved policy content is pending.`);
}
if (failures.length) { console.error(`RELEASE BLOCKED\n${failures.map((failure) => `- ${failure}`).join('\n')}`); process.exitCode = 1; }
else console.log('Configuration checks passed. Consult the release report for browser, security, performance, and deployment evidence.');
