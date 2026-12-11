// Combined RSS 2.0 feed of the 16 blog hubs, served by this Worker at /blog/rss.xml.
// The posts come from data/blog-feed.json, a snapshot that scripts/build-blog-feed.ts writes from the hub repos'
// post frontmatter (only posts that the hub's live sitemap lists). CI has no hub repos, so the snapshot is
// committed, like lib/posts.ts. Refresh it with `pnpm feed:refresh`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { absoluteUrl, HUBS, postHref, SITE } from './site';

export interface FeedItem {
  readonly hub: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  /** YYYY-MM-DD */
  readonly published: string;
  /** YYYY-MM-DD */
  readonly updated: string;
}

export const FEED_PATH = '/blog/rss.xml';
export const FEED_LIMIT = 100;
export const FEED_TITLE = `${SITE.name} guides: all 16 hubs`;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HUB_ORDER = new Map(HUBS.map((hub, index) => [hub.slug, index]));
const HUB_NAME = new Map(HUBS.map((hub) => [hub.slug, hub.name]));

function byNewestInHub(a: FeedItem, b: FeedItem): number {
  return (
    b.published.localeCompare(a.published) ||
    b.updated.localeCompare(a.updated) ||
    a.title.localeCompare(b.title)
  );
}

/**
 * The newest items first. Most posts share a publish date, so posts with the same date take turns by hub
 * (each hub's newest post, then each hub's second post, and so on) instead of filling the feed with one hub.
 */
export function newestItems(items: readonly FeedItem[], limit = FEED_LIMIT): FeedItem[] {
  const rank = new Map<FeedItem, number>();
  // Rank each post inside its hub and publish date, so every hub's first post of a day comes before any second.
  const byHub = new Map<string, FeedItem[]>();
  for (const item of items) {
    const key = `${item.hub} ${item.published}`;
    byHub.set(key, [...(byHub.get(key) ?? []), item]);
  }
  for (const list of byHub.values()) {
    list.sort(byNewestInHub).forEach((item, i) => {
      rank.set(item, i);
    });
  }
  return [...items]
    .sort(
      (a, b) =>
        b.published.localeCompare(a.published) ||
        (rank.get(a) ?? 0) - (rank.get(b) ?? 0) ||
        (HUB_ORDER.get(a.hub) ?? 99) - (HUB_ORDER.get(b.hub) ?? 99),
    )
    .slice(0, limit);
}

export function escapeXml(value: string): string {
  return (
    value
      // biome-ignore lint/suspicious/noControlCharactersInRegex: strips control characters XML 1.0 cannot carry
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;')
  );
}

/** RFC 822 date for RSS 2.0, from a YYYY-MM-DD date at 00:00 UTC. */
export function rfc822(date: string): string {
  const time = DATE.test(date) ? Date.parse(`${date}T00:00:00Z`) : Number.NaN;
  if (Number.isNaN(time)) throw new Error(`Invalid feed date "${date}"`);
  return new Date(time).toUTCString();
}

/** Throws on an unknown hub, a bad slug or date, a missing title or a duplicate, so a bad snapshot fails the build. */
export function assertFeedItems(raw: unknown): FeedItem[] {
  if (!Array.isArray(raw)) throw new Error('blog feed snapshot must be an array');
  const seen = new Set<string>();
  return raw.map((value: unknown, i) => {
    const entry = (value ?? {}) as Partial<FeedItem>;
    const where = `blog feed item ${i} (${entry.hub}/${entry.slug})`;
    if (typeof value !== 'object' || value === null) throw new Error(`${where}: not an object`);
    if (!HUB_ORDER.has(entry.hub ?? '')) throw new Error(`${where}: unknown hub`);
    if (!SLUG.test(entry.slug ?? '')) throw new Error(`${where}: bad slug`);
    if (!entry.title?.trim()) throw new Error(`${where}: missing title`);
    if (typeof entry.description !== 'string') throw new Error(`${where}: missing description`);
    if (!DATE.test(entry.published ?? '') || !DATE.test(entry.updated ?? '')) {
      throw new Error(`${where}: bad date`);
    }
    const key = `${entry.hub}/${entry.slug}`;
    if (seen.has(key)) throw new Error(`${where}: duplicate`);
    seen.add(key);
    return entry as FeedItem;
  });
}

let cached: readonly FeedItem[] | null = null;

/** Reads data/blog-feed.json at build time. */
export function getFeedItems(): readonly FeedItem[] {
  if (cached) return cached;
  const file = resolve(process.cwd(), 'data', 'blog-feed.json');
  cached = assertFeedItems(JSON.parse(readFileSync(file, 'utf8')) as unknown);
  return cached;
}

export function buildRssXml(items: readonly FeedItem[]): string {
  const list = newestItems(items);
  const newest = list.reduce<string | null>((max, item) => {
    const date = item.updated.localeCompare(item.published) > 0 ? item.updated : item.published;
    return !max || date > max ? date : max;
  }, null);
  const body = list
    .map((item) => {
      const url = absoluteUrl(postHref(item.hub, item.slug));
      return [
        '<item>',
        `<title>${escapeXml(item.title)}</title>`,
        `<link>${url}</link>`,
        `<guid isPermaLink="true">${url}</guid>`,
        `<pubDate>${rfc822(item.published)}</pubDate>`,
        `<category>${escapeXml(HUB_NAME.get(item.hub) ?? item.hub)}</category>`,
        `<description>${escapeXml(item.description)}</description>`,
        '</item>',
      ].join('');
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escapeXml(FEED_TITLE)}</title>
<link>${absoluteUrl('/blog/')}</link>
<atom:link href="${absoluteUrl(FEED_PATH)}" rel="self" type="application/rss+xml"/>
<description>${escapeXml(`The ${FEED_LIMIT} newest India-first guides from all 16 Oriz blog hubs.`)}</description>
<language>en-IN</language>
${newest ? `<lastBuildDate>${rfc822(newest)}</lastBuildDate>\n` : ''}${body}
</channel>
</rss>
`;
}
