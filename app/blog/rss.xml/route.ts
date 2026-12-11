import { buildRssXml, getFeedItems } from '@/lib/blog-feed';

export const dynamic = 'force-static';

export function GET() {
  return new Response(buildRssXml(getFeedItems()), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
