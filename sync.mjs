import { cp, lstat, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const siteName = /^[a-z0-9][a-z0-9-]*$/i;
const staticFile = /^(?:[a-z0-9_@-][a-z0-9_.@-]*\.(?:html?|css|js|json|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|pdf|mp4|webm|txt)|LICENSE|LUCIDE-LICENSE)$/i;
const assetDirectory = /^[a-z0-9_][a-z0-9_-]*$/i;

async function directory(path) {
  const info = await lstat(path);
  if (!info.isDirectory()) throw new Error('Expected a real directory: ' + path);
  return realpath(path);
}

async function checkFiles(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (entry.isFile() && staticFile.test(entry.name)) continue;
    if (entry.isDirectory() && assetDirectory.test(entry.name)) {
      await checkFiles(join(path, entry.name));
      continue;
    }
    throw new Error('Unsupported path: ' + join(path, entry.name));
  }
}

export async function syncSites(sourceRoot, publicRoot, routes) {
  const sources = await directory(sourceRoot);
  const output = await directory(publicRoot);
  const seen = new Set();
  const plan = [];

  // Validate every source before replacing any previously published files.
  for (const [repo, sites] of Object.entries(routes)) {
    if (!siteName.test(repo) || !Array.isArray(sites)) throw new Error('Invalid source: ' + repo);
    for (const site of sites) {
      if (typeof site !== 'string' || !siteName.test(site)) throw new Error('Invalid site path: ' + site);
      const key = site.toLowerCase();
      if (seen.has(key)) throw new Error('Duplicate site: ' + site);
      seen.add(key);
      plan.push({ repo, site });
    }
  }
  for (const entry of plan) {
    const repo = await directory(join(sources, entry.repo));
    entry.source = await directory(join(repo, entry.site));
    entry.target = join(output, entry.site);
    if (dirname(repo) !== sources || dirname(entry.source) !== repo ||
        dirname(entry.target) !== output || entry.source === entry.target) {
      throw new Error('Path outside the expected directory: ' + entry.site);
    }
    if (!(await lstat(join(entry.source, 'index.html'))).isFile()) {
      throw new Error('Missing index.html: ' + entry.site);
    }
    await checkFiles(entry.source);
    const target = await lstat(entry.target).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (target && !target.isDirectory()) throw new Error('Invalid output directory: ' + entry.target);
  }
  for (const { source, target } of plan) {
    await rm(target, { recursive: true, force: true });
    await cp(source, target, { recursive: true });
  }
  return plan.length;
}

const file = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === file) {
  const sourceRoot = process.argv[2];
  if (!sourceRoot) throw new Error('Usage: node sync.mjs <folder containing source repositories>');
  const project = dirname(file);
  const routes = JSON.parse(await readFile(join(project, 'sources.json'), 'utf8'));
  console.log('Synchronized %d landing pages.', await syncSites(sourceRoot, join(project, 'public'), routes));
}
