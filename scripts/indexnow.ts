// Pings IndexNow with the root site's URLs (out/sitemap-root.xml) after a deploy.
// The apps and hubs are separate Workers; each can ping for its own URLs.
// Usage: node scripts/indexnow.ts [extra absolute URLs...]   (needs out/ from pnpm build)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildIndexNowBody, findIndexNowKey, INDEXNOW_ENDPOINT, sitemapLocs } from '../lib/indexnow.ts';

const SITE_URL = 'https://oriz.in';
const root = process.cwd();
const sitemap = resolve(root, 'out', 'sitemap-root.xml');
if (!existsSync(sitemap)) {
  console.error('Missing out/sitemap-root.xml. Run pnpm build first.');
  process.exit(1);
}

const publicDir = resolve(root, 'public');
const files = readdirSync(publicDir)
  .filter((name) => name.endsWith('.txt'))
  .map((name) => ({ name, body: readFileSync(join(publicDir, name), 'utf8') }));
const key = findIndexNowKey(files);

const host = new URL(SITE_URL).host;
const urls = [...new Set([...sitemapLocs(readFileSync(sitemap, 'utf8'), host), ...process.argv.slice(2)])];
const body = buildIndexNowBody(SITE_URL, key, urls);

const res = await fetch(INDEXNOW_ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(30_000),
});
// 200 OK and 202 Accepted both mean the submission was received.
if (res.status !== 200 && res.status !== 202) {
  console.error(`IndexNow failed: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  process.exit(1);
}
console.log(`IndexNow OK: HTTP ${res.status}, ${urls.length} URLs submitted.`);
