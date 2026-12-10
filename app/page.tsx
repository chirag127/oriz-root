import { ArrowRight, BookOpen, Database, Settings, Wrench } from 'lucide-react';
import type { Metadata } from 'next';
import { SmartLink } from '@/components/shell/SmartLink';
import { Badge } from '@/components/ui/badge';
import { FEATURED_POSTS, HUB_STATS, TOTAL_PUBLISHED_POSTS } from '@/lib/posts';
import { pageMetadata } from '@/lib/seo';
import { APPS, HUBS, hubHref, postHref, SITE, TOP_TOOLS } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: SITE.name,
  description: SITE.description,
  path: '/',
});

const CARD = 'oriz-card-link flex h-full flex-col gap-1.5 rounded-xl border bg-card p-4 text-card-foreground';

export default function HomePage() {
  const newest = [...FEATURED_POSTS].sort((a, b) => b.published.localeCompare(a.published)).slice(0, 8);
  const hubName = new Map(HUBS.map((h) => [h.slug, h.name]));

  return (
    <div className="space-y-12">
      <section className="space-y-4 border-b pb-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Free tools and guides for India</h1>
        <p className="max-w-3xl text-base text-muted-foreground">
          {SITE.tagline} 10 tool apps, 16 guide hubs and open datasets. No sign-up needed.
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">MIT open source</Badge>
          <Badge variant="outline">Files stay on your device</Badge>
          <Badge variant="outline">{TOTAL_PUBLISHED_POSTS} guides published</Badge>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <SmartLink
            href="/tools/"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Wrench className="size-4" aria-hidden="true" />
            All tools
          </SmartLink>
          <SmartLink
            href="/blog/"
            className="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-4 text-sm font-medium hover:bg-accent"
          >
            <BookOpen className="size-4" aria-hidden="true" />
            All guides
          </SmartLink>
          <SmartLink
            href="/settings/"
            className="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-4 text-sm font-medium hover:bg-accent"
          >
            <Settings className="size-4" aria-hidden="true" />
            Settings
          </SmartLink>
        </div>
      </section>

      <section aria-labelledby="home-top-tools" className="space-y-4">
        <h2 id="home-top-tools" className="text-2xl font-semibold tracking-tight">
          Top tools
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOP_TOOLS.map((tool) => (
            <li key={tool.href}>
              <SmartLink href={tool.href} className={CARD}>
                <span className="flex items-center justify-between font-medium">
                  {tool.title}
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </span>
              </SmartLink>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="home-apps" className="space-y-4">
        <h2 id="home-apps" className="text-2xl font-semibold tracking-tight">
          10 tool apps
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {APPS.map((app) => (
            <li key={app.id}>
              <SmartLink href={app.href} className={CARD}>
                <span className="font-semibold">{app.name}</span>
                <span className="text-sm text-muted-foreground">{app.summary}</span>
              </SmartLink>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="home-hubs" className="space-y-4">
        <h2 id="home-hubs" className="text-2xl font-semibold tracking-tight">
          16 guide hubs
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HUBS.map((hub) => (
            <li key={hub.slug}>
              <SmartLink href={hubHref(hub.slug)} className={CARD}>
                <span className="flex items-center justify-between gap-2 font-semibold">
                  {hub.name}
                  <span className="text-xs font-normal text-muted-foreground">
                    {HUB_STATS[hub.slug]?.count ?? 0} guides
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">{hub.summary}</span>
              </SmartLink>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="home-newest" className="space-y-4">
        <h2 id="home-newest" className="text-2xl font-semibold tracking-tight">
          New guides
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {newest.map((post) => (
            <li key={`${post.hub}/${post.slug}`}>
              <SmartLink href={postHref(post.hub, post.slug)} className={CARD}>
                <span className="text-xs text-muted-foreground">
                  {hubName.get(post.hub) ?? post.hub} · {post.published}
                </span>
                <span className="font-semibold">{post.title}</span>
                <span className="line-clamp-2 text-sm text-muted-foreground">{post.description}</span>
              </SmartLink>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="home-data" className="rounded-xl border bg-card p-6">
        <div className="flex items-start gap-3">
          <Database className="mt-1 size-5" aria-hidden="true" />
          <div className="space-y-2">
            <h2 id="home-data" className="text-lg font-semibold">
              Open datasets
            </h2>
            <p className="text-sm text-muted-foreground">
              IFSC bank codes, income tax slabs, RBI policy rates, HTTP status codes and MIME types. Each one
              names its official source and the date we checked it. Download as JSON or CSV.
            </p>
            <SmartLink href="/data/" className="text-sm font-medium underline underline-offset-4">
              Browse datasets
            </SmartLink>
          </div>
        </div>
      </section>
    </div>
  );
}
