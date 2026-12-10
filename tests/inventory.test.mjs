import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validateInventory } from '../scripts/validate-inventory.mjs';
import { parseContactEmail } from '../src/lib/contact.ts';

test('content inventory rejects duplicate IDs before a collection can overwrite entries', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'qevrion-inventory-'));
  try {
    await writeFile(path.join(directory, 'a.json'), JSON.stringify({ id: 'same', slug: 'first' }));
    await writeFile(path.join(directory, 'b.json'), JSON.stringify({ id: 'same', slug: 'second' }));
    await assert.rejects(validateInventory(directory, directory), /duplicate product ID/);
  } finally { await rm(directory, { recursive: true }); }
});
test('content inventory rejects duplicate slugs and nonexistent screenshots', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'qevrion-inventory-'));
  try {
    await writeFile(path.join(directory, 'a.json'), JSON.stringify({ id: 'first', slug: 'same' }));
    await writeFile(path.join(directory, 'b.json'), JSON.stringify({ id: 'second', slug: 'same' }));
    await assert.rejects(validateInventory(directory, directory), /duplicate product slug/);
    await rm(path.join(directory, 'b.json'));
    await writeFile(path.join(directory, 'a.json'), JSON.stringify({ id: 'first', slug: 'same', screenshots: [{ src: '/images/products/missing.webp' }] }));
    await assert.rejects(validateInventory(directory, directory), /missing screenshot/);
  } finally { await rm(directory, { recursive: true }); }
});
test('contact configuration rejects query injection and newline headers', () => {
  assert.equal(parseContactEmail(undefined), undefined);
  assert.equal(parseContactEmail(' hello@example.com '), 'hello@example.com');
  assert.throws(() => parseContactEmail('hello@example.com?bcc=someone@example.com'), /plain, verified mailbox/);
  assert.throws(() => parseContactEmail('hello@example.com\n'), /plain, verified mailbox/);
});
