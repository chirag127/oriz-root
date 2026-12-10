import type { Metadata } from 'next';
import { LegalShell } from '@/components/shell/LegalShell';
import { MailLink } from '@/components/shell/MailLink';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Grievance redressal',
  description:
    'How to reach the Oriz grievance officer about privacy, content or legal matters, and how fast we reply.',
  path: '/legal/grievance/',
});

export default function GrievancePage() {
  return (
    <LegalShell
      title="Grievance redressal"
      lead="Complaints about personal data, content or legal notices for any Oriz app or guide."
      updated="11 December 2026"
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Legal', href: '/legal/' },
        { label: 'Grievance', href: '/legal/grievance/' },
      ]}
    >
      <h2>Contacts</h2>
      <ul>
        <li>
          Privacy and DPDP grievances (grievance officer: Chirag Singhal): <MailLink user="privacy" />
        </li>
        <li>
          Legal and takedown notices: <MailLink user="legal" />
        </li>
        <li>
          Security reports: <MailLink user="security" />
        </li>
      </ul>
      <h2>What to include</h2>
      <ul>
        <li>Your name and a reply address.</li>
        <li>The page URL or feature.</li>
        <li>What went wrong and what you want us to do.</li>
      </ul>
      <h2>Response times</h2>
      <ul>
        <li>We acknowledge within 3 working days.</li>
        <li>
          We resolve privacy grievances within <strong>30 days</strong>, inside the 90-day limit in the DPDP
          Rules, 2025.
        </li>
      </ul>
      <h2>Escalation</h2>
      <p>
        If you are not satisfied with our final reply, you may approach the Data Protection Board of India.
      </p>
    </LegalShell>
  );
}
