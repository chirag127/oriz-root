import { describe, expect, it } from 'vitest';
import {
  assertFeedItems,
  buildRssXml,
  escapeXml,
  FEED_LIMIT,
  type FeedItem,
  getFeedItems,
  newestItems,
  rfc822,
} from '@/lib/blog-feed';
import { HUBS } from '@/lib/site';

const item = (hub: string, slug: string, published: string, title = `Post ${slug}`): FeedItem => ({
  hub,
  slug,
  title,
  description: `About ${slug}`,
  published,
  updated: published,
});

describe('combined blog feed', () => {
  it('has a committed snapshot that covers all 16 hubs', () => {
    const items = getFeedItems();
    expect(new Set(items.map((i) => i.hub))).toEqual(new Set(HUBS.map((h) => h.slug)));
    expect(items.length).toBeGreaterThanOrEqual(FEED_LIMIT);
  });

  it('builds valid RSS 2.0 with the newest 100 items', () => {
    const xml = buildRssXml(getFeedItems());
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')).toBe(true);
    expect(xml).toContain(
      '<atom:link href="https://oriz.in/blog/rss.xml" rel="self" type="application/rss+xml"/>',
    );
    expect(xml.match(/<item>/g)).toHaveLength(FEED_LIMIT);
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
    for (const [, link] of xml.matchAll(/<link>([^<]+)<\/link>/g)) {
      expect(link).toMatch(/^https:\/\/oriz\.in\/blog\/([a-z]+\/([a-z0-9-]+\/)?)?$/);
    }
  });

  it('puts newer dates first and takes turns by hub on the same date', () => {
    const list = newestItems([
      item('tax', 'a', '2026-12-11'),
      item('tax', 'b', '2026-12-11'),
      item('invest', 'c', '2026-12-11'),
      item('invest', 'd', '2026-12-12'),
      item('style', 'e', '2026-01-01'),
    ]);
    expect(list.map((i) => i.slug)).toEqual(['d', 'c', 'a', 'b', 'e']);
    expect(newestItems(list, 2)).toHaveLength(2);
  });

  it('escapes XML and formats RFC 822 dates', () => {
    expect(escapeXml('A & B <c> "d" \'e\'\u0001')).toBe('A &amp; B &lt;c&gt; &quot;d&quot; &apos;e&apos;');
    expect(rfc822('2026-12-11')).toBe('Fri, 11 Dec 2026 00:00:00 GMT');
    expect(() => rfc822('2026-13-99')).toThrow();
  });

  it('rejects bad snapshot rows', () => {
    expect(() => assertFeedItems([item('nope', 'a', '2026-12-11')])).toThrow(/unknown hub/);
    expect(() => assertFeedItems([item('tax', 'Bad Slug', '2026-12-11')])).toThrow(/bad slug/);
    expect(() => assertFeedItems([item('tax', 'a', '11-12-2026')])).toThrow(/bad date/);
    expect(() => assertFeedItems([item('tax', 'a', '2026-12-11'), item('tax', 'a', '2026-12-11')])).toThrow(
      /duplicate/,
    );
  });
});
