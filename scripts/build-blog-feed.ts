// Refreshes data/blog-feed.json, the post list behind /blog/rss.xml, from the 16 sibling oriz-blog-<hub> repos.
// Run `pnpm feed:refresh` when the hubs publish posts, then commit the JSON. CI has no hub repos and builds from
// the committed snapshot. A post enters the list only when its URL is in the hub's live sitemap
// (https://oriz.in/blog/<hub>/sitemap.xml), so unpublished drafts stay out of the feed.
// Self-contained on purpose: Node runs this file directly, so it cannot import lib/ modules without extensions.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Same slugs and order as HUBS in lib/site.ts. The build validates every hub in the snapshot against HUBS,
// and tests/unit/blog-feed.test.ts checks that the snapshot covers every hub.
const HUB_SLUGS = [
  'invest',
  'tax',
  'banking',
  'careers',
  'business',
  'tech',
  'ai',
  'gov',
  'learn',
  'health',
  'family',
  'home',
  'food',
  'travel',
  'style',
  'leisure',
] as const;

interface FeedItem {
  hub: string;
  slug: string;
  title: string;
  description: string;
  published: string;
  updated: string;
}

const ROOT = process.cwd();
const OUT_FILE = resolve(ROOT, 'data', 'blog-feed.json');
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

function mdxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return mdxFiles(full);
    return entry.name.endsWith('.mdx') ? [full] : [];
  });
}

/** Single-line YAML scalars only (every hub writes title, slug, description and dates on one line). */
function scalar(frontmatter: string, key: string): string {
  const raw = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(frontmatter)?.[1]?.trim() ?? '';
  if (raw.startsWith('>') || raw.startsWith('|'))
    throw new Error(`block scalar for "${key}" is not supported`);
  if (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) return JSON.parse(raw) as string;
  if (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2)
    return raw.slice(1, -1).replaceAll("''", "'");
  return raw;
}

async function liveUrls(hub: string): Promise<Set<string>> {
  const url = `https://oriz.in/blog/${hub}/sitemap.xml`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  const xml = await response.text();
  return new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => (m[1] ?? '').trim()));
}

async function main(): Promise<void> {
  const items: FeedItem[] = [];
  for (const hub of HUB_SLUGS) {
    const content = resolve(ROOT, '..', `oriz-blog-${hub}`, 'content');
    if (!existsSync(content))
      throw new Error(`Missing ${content}. Clone every oriz-blog-* repo next to oriz-in.`);
    const live = await liveUrls(hub);
    let kept = 0;
    let skipped = 0;
    for (const file of mdxFiles(content)) {
      const fm = FRONTMATTER.exec(readFileSync(file, 'utf8'))?.[1];
      if (!fm) throw new Error(`Missing frontmatter in ${file}`);
      const slug = scalar(fm, 'slug');
      if (!live.has(`https://oriz.in/blog/${hub}/${slug}/`)) {
        skipped += 1;
        continue;
      }
      const published = scalar(fm, 'published');
      items.push({
        hub,
        slug,
        title: scalar(fm, 'title'),
        description: scalar(fm, 'description') || scalar(fm, 'tldr'),
        published,
        updated: scalar(fm, 'updated') || published,
      });
      kept += 1;
    }
    console.log(
      `${hub}: ${kept} live posts${skipped ? `, ${skipped} not in the live sitemap (skipped)` : ''}`,
    );
  }
  items.sort((a, b) => a.hub.localeCompare(b.hub) || a.slug.localeCompare(b.slug));
  writeFileSync(OUT_FILE, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
  console.log(
    `build-blog-feed: wrote ${items.length} posts from ${HUB_SLUGS.length} hubs to data/blog-feed.json`,
  );
}

await main();
