import { buildRobots } from '@chirag127/seo';
import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return buildRobots({
    baseUrl: SITE.url,
    sitemapPath: 'sitemap.xml',
    // /settings/ is not blocked: crawlers must reach it to see its noindex tag.
    allow: ['/'],
  });
}
