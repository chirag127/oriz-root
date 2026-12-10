import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { FAQ_GROUPS } from '@/lib/help-data';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Help centre',
  description:
    'Answers to common questions about Oriz tools, AI settings, accounts, privacy and disclaimers.',
  path: '/help/',
});

export default function HelpPage() {
  return (
    <>
      <PageIntro
        title="Help centre"
        lead="Short answers to common questions. For words you do not know, see the glossary."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Help', href: '/help/' },
        ]}
      >
        <div className="flex flex-wrap gap-4 pt-1 text-sm">
          <SmartLink href="/help/glossary/" className="font-medium underline underline-offset-4">
            Glossary
          </SmartLink>
          <SmartLink href="/contact/" className="font-medium underline underline-offset-4">
            Contact us
          </SmartLink>
        </div>
      </PageIntro>
      <div className="max-w-3xl space-y-10">
        {FAQ_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`faq-${group.id}`}>
            <h2 id={`faq-${group.id}`} className="mb-3 text-xl font-semibold tracking-tight">
              {group.title}
            </h2>
            <div className="divide-y rounded-xl border bg-card px-4">
              {group.items.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3 text-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                    <h3>{item.q}</h3>
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    >
                      ▾
                    </span>
                  </summary>
                  <p className="pb-4 text-sm text-muted-foreground">
                    {item.a}{' '}
                    {item.link && (
                      <SmartLink
                        href={item.link.href}
                        className="font-medium text-foreground underline underline-offset-4"
                      >
                        {item.link.label}
                      </SmartLink>
                    )}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
