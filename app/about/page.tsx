import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'About',
  description: 'What Oriz is, how it is built, and how it is paid for.',
  path: '/about/',
});

const BELIEFS = [
  {
    title: 'Your files stay yours',
    text: 'Tools run in your browser. Files and numbers are not uploaded to an Oriz server.',
  },
  {
    title: 'Facts cite sources',
    text: 'Tax rates, limits and card terms name the official source and the date we checked it.',
  },
  {
    title: 'Accounts are optional',
    text: 'Signing in only syncs settings and saved items between your devices.',
  },
  {
    title: 'Free and open',
    text: 'Every tool and guide is free. The code is open source under the MIT licence.',
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <PageIntro
        title="About Oriz"
        lead="Free tools, guides and open data for India, built by one maintainer and open to everyone."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'About', href: '/about/' },
        ]}
      />
      <div className="max-w-3xl space-y-10">
        <ul className="grid gap-3 sm:grid-cols-2">
          {BELIEFS.map((b) => (
            <li key={b.title} className="rounded-xl border bg-card p-5">
              <h2 className="font-semibold">{b.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
            </li>
          ))}
        </ul>
        <div className="oriz-prose">
          <h2>How it is built</h2>
          <p>
            Oriz is a set of static sites on Cloudflare. Each tool app and each guide hub is its own small
            site on a folder of <code>oriz.in</code>. Pages are built ahead of time with Next.js and the
            shadcn/ui components. There is no Oriz server that runs code for you, and no Oriz AI server: AI
            helpers call the services you choose directly from your browser.
          </p>
          <p>
            The source is on <a href={SITE.repo}>GitHub</a>.
          </p>
          <h2>How it is paid for</h2>
          <p>
            Voluntary donations and, where shown, labelled ads. Ads never change what a calculator says or how
            a guide is written. See <SmartLink href="/support/">support plans</SmartLink> and the{' '}
            <SmartLink href="/legal/">disclosures</SmartLink>.
          </p>
          <h2>Who writes the guides</h2>
          <p>
            Guides are written and checked by {SITE.owner}. Money, tax, law and health guides cite primary
            sources, show the date they were last checked and carry a disclaimer. They are not professional
            advice.
          </p>
        </div>
      </div>
    </>
  );
}
