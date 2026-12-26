import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { syncSites } from './sync.mjs';

const routes = { 'elena-sites': ['course'], 'urusel-sites': ['guide'] };

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'site-sync-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const input = join(root, 'input');
  const publicDir = join(root, 'public');
  async function file(path, text) {
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, text);
  }
  await file(join(input, 'elena-sites', 'course', 'index.html'), 'new course');
  await file(join(input, 'elena-sites', 'course', 'assets', 'flags@2x.webp'), 'asset');
  await file(join(input, 'elena-sites', 'unowned', 'index.html'), 'editor copy');
  await file(join(input, 'urusel-sites', 'guide', 'index.html'), 'new guide');
  await file(join(publicDir, 'course', 'index.html'), 'old course');
  await file(join(publicDir, 'course', 'old.css'), 'old style');
  await file(join(publicDir, 'unowned', 'index.html'), 'original');
  return { input, publicDir, file };
}

test('updates only owned paths and removes obsolete assets', async (t) => {
  const { input, publicDir } = await fixture(t);
  await syncSites(input, publicDir, routes);
  assert.equal(await readFile(join(publicDir, 'course', 'index.html'), 'utf8'), 'new course');
  assert.equal(await readFile(join(publicDir, 'guide', 'index.html'), 'utf8'), 'new guide');
  assert.equal(await readFile(join(publicDir, 'course', 'assets', 'flags@2x.webp'), 'utf8'), 'asset');
  await assert.rejects(stat(join(publicDir, 'course', 'old.css')), { code: 'ENOENT' });
  assert.equal(await readFile(join(publicDir, 'unowned', 'index.html'), 'utf8'), 'original');
});

test('rejects missing or disallowed input before touching existing pages', async (t) => {
  const { input, publicDir, file } = await fixture(t);
  await assert.rejects(syncSites(input, publicDir, { ...routes, 'urusel-sites': ['missing'] }), /missing/i);
  await file(join(input, 'urusel-sites', 'guide', '.env'), 'not for publication');
  await assert.rejects(syncSites(input, publicDir, routes), /Unsupported path/);
  assert.equal(await readFile(join(publicDir, 'course', 'index.html'), 'utf8'), 'old course');
});

test('rejects duplicate and escaping ownership paths', async (t) => {
  const { input, publicDir } = await fixture(t);
  await assert.rejects(syncSites(input, publicDir, { ...routes, 'irina-sites': ['Course'] }), /Duplicate/);
  await assert.rejects(syncSites(input, publicDir, { 'elena-sites': ['../outside'] }), /Invalid/);
});
