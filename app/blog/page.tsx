import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { Badge } from '@/components/ui/badge';
import { FEED_PATH, FEED_TITLE } from '@/lib/blog-feed';
import { FEATURED_POSTS, HUB_STATS, TOTAL_PUBLISHED_POSTS } from '@/lib/posts';
import { pageMetadata } from '@/lib/seo';
import { HUBS, hubHref, postHref } from '@/lib/site';

const base = pageMetadata({
  title: 'Guides: 16 hubs',
  description:
    'India-first guides in 16 hubs: investing, tax, banking, careers, business, tech, AI, government, learning, health, family, home, food, travel, style and leisure.',
  path: '/blog/',
});

export const metadata: Metadata = {
  ...base,
  alternates: {
    ...base.alternates,
    types: { 'application/rss+xml': [{ url: FEED_PATH, title: FEED_TITLE }] },
  },
};

export default function BlogIndexPage() {
  const featured = new Map(FEATURED_POSTS.map((p) => [p.hub, p]));
  return (
    <>
      <PageIntro
        title="Guides"
        lead={`${TOTAL_PUBLISHED_POSTS} guides in 16 hubs. Money, tax, health and law guides cite primary sources and show the date they were last checked.`}
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Blog', href: '/blog/' },
        ]}
      >
        <p className="text-sm">
          <a href={FEED_PATH} className="font-medium underline underline-offset-4">
            RSS feed of the 100 newest guides from all 16 hubs
          </a>
        </p>
      </PageIntro>
      <ul className="grid gap-4 md:grid-cols-2">
        {HUBS.map((hub) => {
          const post = featured.get(hub.slug);
          const stats = HUB_STATS[hub.slug];
          return (
            <li key={hub.slug} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold tracking-tight">
                  <SmartLink href={hubHref(hub.slug)} className="hover:underline">
                    {hub.name}
                  </SmartLink>
                </h2>
                <div className="flex gap-1.5">
                  {hub.ymyl && <Badge variant="outline">Sources checked</Badge>}
                  <Badge variant="secondary">{stats?.count ?? 0} guides</Badge>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{hub.summary}</p>
              {post && (
                <p className="text-sm">
                  <span className="text-muted-foreground">Start with: </span>
                  <SmartLink
                    href={postHref(post.hub, post.slug)}
                    className="font-medium underline underline-offset-4"
                  >
                    {post.title}
                  </SmartLink>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
