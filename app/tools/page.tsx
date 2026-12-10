import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';
import { APPS } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'All tools',
  description:
    'Every free Oriz tool app: documents, images, text, developer tools, money, markets, cards, learning, design and play.',
  path: '/tools/',
});

export default function ToolsPage() {
  return (
    <>
      <PageIntro
        title="All tools"
        lead="10 apps that run in your browser. Your files and numbers stay on your device."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Tools', href: '/tools/' },
        ]}
      />
      <div className="space-y-6">
        {APPS.map((app) => (
          <section key={app.id} aria-labelledby={`app-${app.id}`} className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`app-${app.id}`} className="text-xl font-semibold tracking-tight">
                <SmartLink href={app.href} className="hover:underline">
                  {app.name}
                </SmartLink>
              </h2>
              <SmartLink href={app.href} className="text-sm font-medium underline underline-offset-4">
                Open {app.name}
              </SmartLink>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{app.summary}</p>
            {app.tools.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {app.tools.map((tool) => (
                  <li key={tool.href}>
                    <SmartLink
                      href={tool.href}
                      className="oriz-card-link block rounded-md border px-3 py-2 text-sm font-medium"
                    >
                      {tool.title}
                    </SmartLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
