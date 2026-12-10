import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const failures = [];
let inspected = 0;
const patterns = [
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'private key'],
  [/\bAKIA[A-Z0-9]{16}\b/, 'AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'GitHub token'],
  [/\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/, 'API secret'],
  [/dangerouslySetInnerHTML|\beval\s*\(|\bnew Function\s*\(/, 'unsafe HTML or code evaluation'],
];

async function scan(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) await scan(file);
    else if (/\.(astro|ts|tsx|mjs|json|css|svg|conf|yaml)$/.test(entry.name)) {
      const content = await readFile(file, 'utf8');
      inspected++;
      for (const [pattern, reason] of patterns) {
        if (pattern.test(content)) failures.push(`${file}: ${reason}`);
      }
      if (/\.astro$/.test(file) && /target="_blank"/.test(content) && !/rel="noopener noreferrer"/.test(content)) failures.push(`${file}: unsafe external link`);
    }
  }
}

// Explicitly scoped to application source. Never traverse unrelated or protected artifacts.
await scan('src');
await scan('public');
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log(`PASS: ${inspected} application files scanned for selected secret patterns and unsafe source constructs. Dependency audit and runtime header checks are separate checks.`);
