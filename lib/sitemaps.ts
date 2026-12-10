// Root sitemap index and root-page sitemap builders for oriz.in.
import { getDatasets } from '@/lib/data/registry';
import { datasetPath } from '@/lib/data/schema';
import { APPS, absoluteUrl, HUBS, hubHref } from '@/lib/site';

export const ROOT_INDEXABLE_PATHS: readonly string[] = [
  '/',
  '/tools/',
  '/blog/',
  '/data/',
  '/help/',
  '/help/glossary/',
  '/about/',
  '/privacy/',
  '/terms/',
  '/legal/',
  '/legal/data-rights/',
  '/legal/grievance/',
  '/support/',
  '/contact/',
];

function xmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** Child sitemaps referenced by the root https://oriz.in/sitemap.xml sitemap index. */
export function childSitemapUrls(): string[] {
  const urls: string[] = [absoluteUrl('/sitemap-root.xml')];
  for (const app of APPS) {
    const base = app.href.endsWith('/') ? app.href : `${app.href}/`;
    urls.push(absoluteUrl(`${base}sitemap.xml`));
  }
  for (const hub of HUBS) {
    urls.push(absoluteUrl(`${hubHref(hub.slug)}sitemap.xml`));
  }
  return urls;
}

export function buildSitemapIndexXml(lastmod?: string): string {
  const dateTag = lastmod ? `<lastmod>${xmlEscape(lastmod)}</lastmod>` : '';
  const items = childSitemapUrls()
    .map((loc) => `  <sitemap><loc>${xmlEscape(loc)}</loc>${dateTag}</sitemap>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>\n`;
}

export function rootSitemapUrls(): string[] {
  const datasets = getDatasets().map((d) => datasetPath(d.slug));
  return [...ROOT_INDEXABLE_PATHS, ...datasets].map(absoluteUrl);
}

export function buildRootSitemapXml(lastmod?: string): string {
  const dateTag = lastmod ? `<lastmod>${xmlEscape(lastmod)}</lastmod>` : '';
  const items = rootSitemapUrls()
    .map((loc) => `  <url><loc>${xmlEscape(loc)}</loc>${dateTag}</url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}
