import type { Metadata } from 'next';
import { LegalShell } from '@/components/shell/LegalShell';
import { MailLink } from '@/components/shell/MailLink';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Legal and disclaimers',
  description:
    'Finance, tax, health, legal and AI disclaimers, ad and affiliate disclosures, and accessibility for every Oriz app and guide.',
  path: '/legal/',
});

export default function LegalPage() {
  return (
    <LegalShell
      title="Legal and disclaimers"
      lead="Plain-language disclaimers that apply to every Oriz app and guide hub."
      updated="11 December 2026"
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Legal', href: '/legal/' },
      ]}
    >
      <p>
        Policies: <SmartLink href="/privacy/">privacy</SmartLink>, <SmartLink href="/terms/">terms</SmartLink>
        , <SmartLink href="/legal/data-rights/">your data rights</SmartLink>,{' '}
        <SmartLink href="/legal/grievance/">grievance redressal</SmartLink>.
      </p>

      <h2 id="finance">Money, tax and investing</h2>
      <p>
        Oriz is not a SEBI-registered investment adviser or research analyst, a stockbroker, a chartered
        accountant or a bank. Calculators give estimates from the numbers you enter and the rules we cite.
        Guides explain and compare; they never say what to buy or sell. Market prices in educational content
        may be delayed. Check tax figures against the Income-tax Act 2025 and the Income Tax Department before
        you file.
      </p>

      <h2 id="health">Health</h2>
      <p>
        Health guides are for general information. They are not medical advice, diagnosis or treatment. Talk
        to a registered doctor about your own health. In an emergency, call 112.
      </p>

      <h2 id="law">Law and government</h2>
      <p>
        Guides on law, IDs and government schemes summarise official rules. They are not legal advice. Scheme
        rules, fees and forms change; the official portal is the final word.
      </p>

      <h2 id="ai">AI</h2>
      <p>
        AI helpers use third-party or on-device models. Answers can be wrong or out of date. AI is used to
        explain numbers that Oriz calculates in code; it never replaces those numbers. Oriz guides contain no
        runtime AI text.
      </p>

      <h2 id="ads">Ads, affiliate links and donations</h2>
      <p>
        Ads are labelled <strong>Advertisement</strong>. Affiliate links, if any, are labelled and use{' '}
        <code>rel=&quot;sponsored&quot;</code>. Donations carry recognition perks only. None of these change a
        calculator, a ranking or a guide. Ads are off on health guides that discuss medicines and on
        children&apos;s AI screens.
      </p>

      <h2 id="accessibility">Accessibility</h2>
      <p>
        Oriz aims to meet WCAG 2.2 level AA in light and dark mode: keyboard access, visible focus, one
        heading 1 per page and labelled fields. If something is hard to use, email <MailLink user="support" />
        .
      </p>

      <h2 id="security">Security</h2>
      <p>
        Report a security issue privately to <MailLink user="security" />. See{' '}
        <a href="/.well-known/security.txt">security.txt</a>. We do not run a paid bug bounty.
      </p>
    </LegalShell>
  );
}
