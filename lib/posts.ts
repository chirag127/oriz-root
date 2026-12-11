// Guide counts and featured posts for the home page, read at build time from the oriz-guides post snapshot
// (oriz-guides/data/blog-feed.json, written by `pnpm feed` in oriz-guides from the 16 hub checkouts and their
// live sitemaps). The checkout is $ORIZ_GUIDES_DIR, default ../oriz-guides. CI checks it out next to this repo.
// Server only: it uses node:fs.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { HUBS } from './site';

export interface FeaturedPost {
  readonly hub: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly type: 'pillar' | 'supporting';
  readonly published: string;
  readonly updated: string;
}

export interface HubStats {
  readonly count: number;
  readonly categories: readonly string[];
}

export function guidesDir(): string {
  return resolve(process.cwd(), process.env.ORIZ_GUIDES_DIR?.trim() || '../oriz-guides');
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Throws on a row this site cannot render, so a bad snapshot fails the build. */
export function parseSnapshot(raw: unknown): FeaturedPost[] {
  if (!Array.isArray(raw)) throw new Error('oriz-guides blog-feed.json must be an array');
  const hubs = new Set(HUBS.map((h) => h.slug));
  return raw.map((value: unknown, i) => {
    const row = (value ?? {}) as Partial<FeaturedPost>;
    if (!hubs.has(row.hub ?? '') || !row.slug || !row.title || !DATE.test(row.published ?? '')) {
      throw new Error(`oriz-guides blog-feed.json row ${i} (${row.hub}/${row.slug}) is not valid`);
    }
    return row as FeaturedPost;
  });
}

function newestFirst(a: FeaturedPost, b: FeaturedPost): number {
  return (
    b.published.localeCompare(a.published) ||
    b.updated.localeCompare(a.updated) ||
    a.title.localeCompare(b.title)
  );
}

export interface GuideSummary {
  readonly total: number;
  readonly stats: Readonly<Record<string, HubStats>>;
  /** One post per hub that has posts: its newest pillar guide, else its newest post. */
  readonly featured: readonly FeaturedPost[];
}

export function summarizePosts(posts: readonly FeaturedPost[]): GuideSummary {
  const stats: Record<string, HubStats> = {};
  const featured: FeaturedPost[] = [];
  for (const hub of HUBS) {
    const own = posts.filter((p) => p.hub === hub.slug).sort(newestFirst);
    stats[hub.slug] = { count: own.length, categories: [...new Set(own.map((p) => p.category))].sort() };
    const pick = own.find((p) => p.type === 'pillar') ?? own[0];
    if (pick) featured.push(pick);
  }
  return { total: posts.length, stats, featured };
}

function load(): GuideSummary {
  const file = resolve(guidesDir(), 'data', 'blog-feed.json');
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new Error(`Missing ${file}. Clone chirag127/oriz-guides next to oriz-in or set ORIZ_GUIDES_DIR.`);
  }
  return summarizePosts(parseSnapshot(JSON.parse(text) as unknown));
}

const SUMMARY = load();

export const HUB_STATS: Readonly<Record<string, HubStats>> = SUMMARY.stats;
export const FEATURED_POSTS: readonly FeaturedPost[] = SUMMARY.featured;
export const TOTAL_PUBLISHED_POSTS: number = SUMMARY.total;
