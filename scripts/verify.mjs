import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';

const checks = [
  ['source-tests', ['npm', 'run', 'test:source']],
  ['source-security', ['npm', 'run', 'audit:source']],
  ['content-inventory', ['node', 'scripts/validate-inventory.mjs']],
  ['typecheck', ['npm', 'run', 'check']],
  ['unit-tests', ['npm', 'test']],
  ['production-build', ['npm', 'run', 'build']],
  ['draft-integration', ['npm', 'run', 'test:preview']],
  ['browser-tests', ['npm', 'run', 'test:e2e']],
  ['performance', ['npm', 'run', 'perf']],
  ['dependency-security', ['npm', 'audit', '--audit-level=high', '--json', '--cache=/private/tmp/qevrion-npm-cache', '--fetch-timeout=10000', '--fetch-retries=0']],
  ['docker-configuration', ['docker', 'compose', 'config', '--quiet']],
  ['release-configuration', ['npm', 'run', 'release:check']],
];
await mkdir('artifacts/verification', { recursive: true });
const results = [];
for (const [name, [command, ...args]] of checks) {
  const start = Date.now();
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 240000, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' } });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? `\n${result.error.message}\n` : ''}`;
  const blocked = /not found|ENOENT|ENOLOCK|ENOTFOUND|ERR_MODULE_NOT_FOUND|RELEASE BLOCKED/.test(output);
  const status = result.status === 0 ? 'PASS' : blocked ? 'BLOCKED' : 'FAIL';
  const record = { name, command: [command, ...args].join(' '), status, exitCode: result.status, durationMs: Date.now() - start, log: `${name}.log` };
  results.push(record);
  await writeFile(`artifacts/verification/${name}.log`, output);
  console.log(`${status}: ${record.name} (${record.durationMs}ms)`);
}
await writeFile('artifacts/verification/results.json', JSON.stringify({ generatedAt: new Date().toISOString(), node: process.version, results }, null, 2) + '\n');
if (results.some((result) => result.status !== 'PASS')) process.exitCode = 1;
