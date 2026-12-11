import type { Metadata } from 'next';
import { LegalShell } from '@/components/shell/LegalShell';
import { MailLink } from '@/components/shell/MailLink';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Privacy policy',
  description:
    'What personal data the Oriz apps and guide hubs process, why, where it goes, and your rights under the Digital Personal Data Protection Act, 2023.',
  path: '/privacy/',
});

// Written to the DPDP Act 2023 and the DPDP Rules 2025 (notice, consent, grievance and children rules).
// Act: https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf
const ROWS = [
  [
    'IP address and browser headers',
    'Deliver pages and stop abuse',
    'Cloudflare (hosting)',
    'Short-lived edge logs; Oriz keeps no raw IP logs',
  ],
  [
    'Page views without cookies',
    'Count visits and popular pages',
    'Cloudflare Web Analytics (always on, cookieless)',
    'Aggregated by Cloudflare',
  ],
  [
    'Analytics and session recordings',
    'Improve pages, only after you accept',
    'Google Analytics 4, Microsoft Clarity, PostHog',
    'Until you withdraw consent or the provider deletes it',
  ],
  [
    'Error reports (error message, page address without query, browser stack trace)',
    'Find and fix broken pages, only after you accept analytics',
    'Sentry (10% of errors, no IP address, no session replay)',
    'Up to 30 days under the Sentry free plan',
  ],
  [
    'Ad requests',
    'Show ads when ads are switched on',
    'Google AdSense',
    'Under Google’s policies; you can turn ads off in Settings',
  ],
  ['Files, text and numbers you enter in tools', 'Run the tool', 'Your browser only', 'Never sent to Oriz'],
  [
    'AI prompts',
    'Answer when you use an AI helper',
    'The AI service you allow (keyless, on-device or your own key)',
    'Not stored by Oriz; on-device models keep it on your device',
  ],
  [
    'Your own API keys and AI settings',
    'Call the provider you chose',
    'Your browser; your own Firestore document if you sign in',
    'Until you delete them or your account',
  ],
  [
    'Account email, name and synced items',
    'Optional sign-in and sync',
    'Google Firebase Auth and Cloud Firestore',
    'Until you delete your account',
  ],
  [
    'Emails you send us',
    'Answer your request',
    'Oriz inbox',
    'As long as needed, and at least 1 year for DPDP records',
  ],
] as const;

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy policy"
      lead="This notice covers every Oriz app and guide hub on oriz.in: what we process, why, where it goes and how to control it."
      updated="11 December 2026"
      crumbs={[
        { label: 'Home', href: '/' },
        { label: 'Privacy', href: '/privacy/' },
      ]}
    >
      <h2>1. Who we are</h2>
      <p>
        Oriz (<code>oriz.in</code>) is an independent Indian website run by Chirag Singhal. It offers free
        browser tools, guides and open datasets. It is the data fiduciary for the processing below. Privacy
        contact and grievance officer: <MailLink user="privacy" />.
      </p>

      <h2>2. Most tools never see your data</h2>
      <p>
        PDF, image, text, developer, money, markets, cards, learning, design and play tools run inside your
        browser. Your files and numbers stay on your device. Saved items stay in your browser storage unless
        you sign in to sync them.
      </p>

      <h2>3. What we process</h2>
      <div className="overflow-x-auto">
        <table>
          <caption className="sr-only">Personal data processed by Oriz</caption>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Purpose</th>
              <th scope="col">Where it goes</th>
              <th scope="col">How long</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([data, purpose, where, kept]) => (
              <tr key={data}>
                <td>{data}</td>
                <td>{purpose}</td>
                <td>{where}</td>
                <td>{kept}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>4. Consent</h2>
      <p>
        Cloudflare Web Analytics uses no cookies and runs always. Google Analytics 4, Microsoft Clarity and
        PostHog load only after you choose Accept in the consent card, and so does Sentry error reporting. A
        Global Privacy Control signal is treated as a rejection. You can change your choice any time with{' '}
        <strong>Privacy choices</strong> in the footer or on <SmartLink href="/settings/">Settings</SmartLink>
        . Withdrawing consent is as easy as giving it.
      </p>

      <h2>5. AI helpers</h2>
      <p>
        AI is optional and asks for your consent once per device. Prompts go straight from your browser to the
        service you allow. Free keyless services are run by third parties who may log prompts. Features that
        handle personal documents (resumes, invoices, PDFs, card statements) use on-device models only unless
        you allow more. Do not send PAN, Aadhaar, bank or health details to cloud AI services. Control it on{' '}
        <SmartLink href="/settings/ai/">AI settings</SmartLink>.
      </p>

      <h2>6. Ads</h2>
      <p>
        Some pages may show Google AdSense ads, clearly labelled. Ads are not shown inside AI answers or on
        children&apos;s AI screens. You can turn ads off on your device in{' '}
        <SmartLink href="/settings/">Settings</SmartLink>.
      </p>

      <h2>7. Children</h2>
      <p>
        Accounts are for people aged 18 and over. We do not knowingly process a child&apos;s personal data
        without verifiable parental consent, and we do not track or target ads at children. Learning and play
        tools work without an account. If you think a child shared personal data with us, email{' '}
        <MailLink user="privacy" /> and we will delete it.
      </p>

      <h2>8. Transfers outside India</h2>
      <p>
        Cloudflare, Google and AI providers may process data outside India. The DPDP Act allows this except to
        countries the Government of India restricts.
      </p>

      <h2>9. Your rights</h2>
      <p>
        You can ask for a summary of your data, correct it, erase it, nominate someone to act for you,
        withdraw consent and raise a grievance. See{' '}
        <SmartLink href="/legal/data-rights/">your data rights</SmartLink>. We answer within 30 days. If you
        are not satisfied, you may complain to the Data Protection Board of India.
      </p>

      <h2>10. Security and breaches</h2>
      <p>
        Data is sent over HTTPS. Firestore rules let each signed-in user read and write only their own
        document. If a personal data breach affects you, we will tell you and the Data Protection Board
        without delay, as the DPDP Rules require.
      </p>
    </LegalShell>
  );
}
