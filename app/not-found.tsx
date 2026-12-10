import type { Metadata } from 'next';
import { SmartLink } from '@/components/shell/SmartLink';

export const metadata: Metadata = {
  title: 'Page not found | Oriz',
  description: 'This page does not exist on oriz.in.',
  robots: { index: false, follow: false },
};

const LINKS = [
  { title: 'Home', href: '/' },
  { title: 'All tools', href: '/tools/' },
  { title: 'All guides', href: '/blog/' },
  { title: 'Open datasets', href: '/data/' },
  { title: 'Help centre', href: '/help/' },
] as const;

export default function NotFound() {
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        This page does not exist. It may have moved when Oriz was rebuilt. Try search (Ctrl K) or one of
        these:
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {LINKS.map((l) => (
          <li key={l.href}>
            <SmartLink href={l.href} className="oriz-card-link block rounded-md border px-3 py-2 font-medium">
              {l.title}
            </SmartLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
