import type { Metadata } from 'next';
import { MailLink } from '@/components/shell/MailLink';
import { PageIntro } from '@/components/shell/PageIntro';
import { pageMetadata } from '@/lib/seo';
import { CONTACT_ADDRESSES } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Contact',
  description: 'Email addresses for Oriz support, privacy, security and legal requests.',
  path: '/contact/',
});

export default function ContactPage() {
  return (
    <>
      <PageIntro
        title="Contact"
        lead="Email is the only way to reach us. Pick the address that fits your message."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Contact', href: '/contact/' },
        ]}
      />
      <dl className="max-w-2xl divide-y rounded-xl border bg-card">
        {CONTACT_ADDRESSES.map((c) => (
          <div key={c.user} className="grid gap-1 px-5 py-4 sm:grid-cols-[8rem_1fr]">
            <dt className="font-semibold">{c.role}</dt>
            <dd className="text-sm text-muted-foreground">
              <MailLink user={c.user} /> {c.note}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
