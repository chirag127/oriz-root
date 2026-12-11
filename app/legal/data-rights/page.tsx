import type { Metadata } from 'next';
import { LegalShell } from '@/components/shell/LegalShell';
import { MailLink } from '@/components/shell/MailLink';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Your data rights',
  description:
    'How to see, correct or delete your data, withdraw consent or nominate someone under the DPDP Act.',
  path: '/legal/data-rights/',
});

export default function DataRightsPage() {
  return (
    <LegalShell
      title="Your data rights"
      lead="Under the Digital Personal Data Protection Act, 2023 you control your personal data. Most of it lives only in your browser, so you can clear it yourself."
      updated="11 December 2026"
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Legal', href: '/legal/' },
        { label: 'Data rights', href: '/legal/data-rights/' },
      ]}
    >
      <h2>Data on your device</h2>
      <p>
        Saved items, AI settings, keys and consent choices are in your browser storage. To delete them, use{' '}
        <strong>Reset AI settings</strong> on <SmartLink href="/settings/#ai">AI settings</SmartLink>, or
        clear site data for <code>oriz.in</code> in your browser.
      </p>
      <h2>Withdraw consent</h2>
      <p>
        Select <strong>Privacy choices</strong> in the footer or on{' '}
        <SmartLink href="/settings/">Settings</SmartLink> and choose Reject. Optional analytics stop loading
        at once.
      </p>
      <h2>Synced account data</h2>
      <ol>
        <li>
          Email <MailLink user="privacy" /> from the address on your account.
        </li>
        <li>
          Write &quot;Data access&quot;, &quot;Data correction&quot; or &quot;Account deletion&quot; in the
          subject.
        </li>
        <li>We check the request comes from you and complete it within 30 days.</li>
      </ol>
      <h2>Nominate someone</h2>
      <p>
        You may nominate a person to use these rights if you die or cannot act. Email{' '}
        <MailLink user="privacy" /> with their details.
      </p>
      <h2>Complaints</h2>
      <p>
        See <SmartLink href="/legal/grievance/">grievance redressal</SmartLink>. You may also approach the
        Data Protection Board of India.
      </p>
    </LegalShell>
  );
}
