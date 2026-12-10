import type { Metadata } from 'next';
import { LegalShell } from '@/components/shell/LegalShell';
import { MailLink } from '@/components/shell/MailLink';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Terms of use',
  description: 'Terms for using the Oriz tool apps, guide hubs, datasets and optional accounts.',
  path: '/terms/',
});

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of use"
      lead="By using any Oriz app or guide on oriz.in, you agree to these terms."
      updated="11 December 2026"
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Terms', href: '/terms/' },
      ]}
    >
      <h2>1. Information only</h2>
      <p>
        Oriz tools, guides and datasets are for general information and learning. They are not financial,
        investment, tax, legal or medical advice. Read the <SmartLink href="/legal/">disclaimers</SmartLink>{' '}
        and check important numbers against the official source or a qualified professional.
      </p>
      <h2>2. Accuracy</h2>
      <p>
        We cite official sources and dates, and we mark unknown values as unknown. Rules, rates and bank terms
        change without notice, so a page can be out of date when you read it.
      </p>
      <h2>3. AI output</h2>
      <p>
        AI answers come from third-party or on-device models. They can be wrong. Check them before you use
        them, and do not rely on them for decisions about money, health or the law.
      </p>
      <h2>4. Accounts</h2>
      <p>
        Accounts are optional and for people aged 18 and over. You are responsible for your sign-in method and
        for any API keys you add.
      </p>
      <h2>5. Acceptable use</h2>
      <ul>
        <li>Do not break Indian law or use the tools to make forged or misleading documents.</li>
        <li>Do not try to disrupt the site or scrape it in a way that slows it for others.</li>
        <li>Do not impersonate Oriz, a bank or a government body.</li>
      </ul>
      <h2>6. Code and content</h2>
      <p>
        The site code is open source under the MIT licence on <a href={SITE.repo}>GitHub</a>. Bank, card and
        brand names belong to their owners and are used only to identify and compare. Datasets keep the
        licence of their source.
      </p>
      <h2>7. No warranty</h2>
      <p>
        Oriz is provided as is, without warranty. To the extent the law allows, Oriz and its maintainer are
        not liable for loss arising from use of the site, its tools, datasets or AI helpers.
      </p>
      <h2>8. Law and contact</h2>
      <p>
        These terms are governed by the laws of India. Legal notices: <MailLink user="legal" />. Grievances:
        see <SmartLink href="/legal/grievance/">grievance redressal</SmartLink>.
      </p>
    </LegalShell>
  );
}
