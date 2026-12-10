import { describe, expect, it } from 'vitest';
import { isLocalRootRoute } from '@/components/shell/SmartLink';
import { csvCell } from '@/lib/data/csv';
import { getDatasets } from '@/lib/data/registry';
import { buildDonationOptions, buildUpiUri } from '@/lib/donations';
import { FEATURED_POSTS, HUB_STATS } from '@/lib/posts';
import { APPS, HUBS, postHref } from '@/lib/site';
import { buildSitemapIndexXml, childSitemapUrls, rootSitemapUrls } from '@/lib/sitemaps';

describe('directory', () => {
  it('lists exactly 10 apps and 16 hubs with unique paths', () => {
    expect(APPS).toHaveLength(10);
    expect(HUBS).toHaveLength(16);
    expect(new Set(APPS.map((a) => a.href)).size).toBe(10);
    expect(new Set(HUBS.map((h) => h.slug)).size).toBe(16);
    for (const app of APPS) expect(app.href).toMatch(/^\/[a-z-]+\/$/);
  });

  it('builds post links inside the hub base path', () => {
    expect(postHref('tax', 'income-tax-india-2026-27-guide')).toBe(
      '/blog/tax/income-tax-india-2026-27-guide/',
    );
  });

  it('has hub stats for every hub and featured posts only from known hubs', () => {
    const slugs = new Set(HUBS.map((h) => h.slug));
    for (const hub of HUBS) expect(HUB_STATS[hub.slug]).toBeDefined();
    for (const post of FEATURED_POSTS) expect(slugs.has(post.hub)).toBe(true);
  });
});

describe('SmartLink routing', () => {
  it('uses client navigation only for root-Worker routes', () => {
    expect(isLocalRootRoute('/')).toBe(true);
    expect(isLocalRootRoute('/settings/ai/')).toBe(true);
    expect(isLocalRootRoute('/data/bank-codes/')).toBe(true);
    expect(isLocalRootRoute('/legal/grievance/')).toBe(true);
    expect(isLocalRootRoute('/pdf/merge/')).toBe(false);
    expect(isLocalRootRoute('/blog/tax/')).toBe(false);
    expect(isLocalRootRoute('/data/bank-codes/data.csv')).toBe(false);
    expect(isLocalRootRoute('https://github.com/')).toBe(false);
  });
});

describe('sitemaps', () => {
  it('indexes the root sitemap plus one per app and hub', () => {
    const urls = childSitemapUrls();
    expect(urls).toHaveLength(1 + 10 + 16);
    expect(urls).toContain('https://oriz.in/sitemap-root.xml');
    expect(urls).toContain('https://oriz.in/pdf/sitemap.xml');
    expect(urls).toContain('https://oriz.in/blog/leisure/sitemap.xml');
    expect(buildSitemapIndexXml('2026-12-11')).toContain('<sitemapindex');
  });

  it('keeps settings pages out of the root sitemap', () => {
    const urls = rootSitemapUrls();
    expect(urls).toContain('https://oriz.in/');
    expect(urls.some((u) => u.includes('/settings/'))).toBe(false);
  });
});

describe('datasets', () => {
  it('loads and validates every dataset file', () => {
    const all = getDatasets();
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (const d of all) expect(d.source.url.startsWith('https://')).toBe(true);
  });

  it('guards CSV cells against formula injection', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell(null)).toBe('');
  });
});

describe('donations', () => {
  it('drops non-https links and builds a UPI uri', () => {
    expect(buildDonationOptions({ kofiUrl: 'http://ko-fi.com/x' })).toHaveLength(0);
    expect(buildDonationOptions({ kofiUrl: 'https://ko-fi.com/x' })).toHaveLength(1);
    expect(buildUpiUri('name@bank')).toBe('upi://pay?pa=name%40bank&pn=Oriz&cu=INR');
  });
});
