import { buildSitemapIndexXml } from '@/lib/sitemaps';

export const dynamic = 'force-static';

export function GET() {
  const today = new Date().toISOString().slice(0, 10);
  return new Response(buildSitemapIndexXml(today), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
