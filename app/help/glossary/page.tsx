import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { GLOSSARY_TERMS } from '@/lib/help-data';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Glossary',
  description: 'Plain definitions of money, tax, privacy and web terms used across Oriz.',
  path: '/help/glossary/',
});

export default function GlossaryPage() {
  return (
    <>
      <PageIntro
        title="Glossary"
        lead="Plain definitions of terms used across Oriz. Exact rules change; each tool and guide cites its source."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Help', href: '/help/' },
          { label: 'Glossary', href: '/help/glossary/' },
        ]}
      />
      <nav aria-label="Jump to a term" className="mb-6 flex flex-wrap gap-1.5">
        {GLOSSARY_TERMS.map((t) => (
          <a
            key={t.id}
            href={`#${t.id}`}
            className="rounded-md border px-2 py-1 text-xs font-medium hover:bg-muted"
          >
            {t.term}
          </a>
        ))}
      </nav>
      <dl className="max-w-3xl divide-y rounded-xl border bg-card">
        {GLOSSARY_TERMS.map((t) => (
          <div key={t.id} className="grid gap-1 px-5 py-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
            <dt id={t.id} className="scroll-mt-20 font-semibold">
              {t.term}
            </dt>
            <dd className="text-sm text-muted-foreground">{t.def}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
