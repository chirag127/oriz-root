import type { Metadata } from 'next';
import { GetAlerts } from '@/components/push/GetAlerts';
import { AiSettingsClient } from '@/components/settings/AiSettingsClient';
import { AccountCard, AuthArea } from '@/components/settings/AuthArea';
import { DisplayCard, PrivacyCard } from '@/components/settings/PreferencesCard';
import { PageIntro } from '@/components/shell/PageIntro';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Settings',
  description:
    'AI services and their order, privacy per feature, own keys, account sync, theme, sidebar, ads and privacy settings shared by every Oriz app.',
  path: '/settings/',
  noindex: true,
});

const SECTIONS = [
  { id: 'ai', label: 'AI' },
  { id: 'account', label: 'Account and sync' },
  { id: 'display', label: 'Theme and sidebar' },
  { id: 'privacy', label: 'Ads and privacy' },
] as const;

const HEADING = 'scroll-mt-6 text-xl font-semibold tracking-tight';

export default function SettingsPage() {
  return (
    <>
      <PageIntro
        title="Settings"
        lead="One place for every Oriz app. These settings apply to all of oriz.in in this browser, and sync to your account when you sign in."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings/' },
        ]}
      >
        <nav aria-label="Settings sections">
          <ul className="flex flex-wrap gap-2 text-sm">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="inline-flex h-8 items-center rounded-md border bg-background px-3 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageIntro>
      <AuthArea>
        <div className="max-w-3xl space-y-10">
          <section aria-labelledby="ai" className="space-y-3">
            <h2 id="ai" className={HEADING}>
              AI
            </h2>
            <p className="text-sm text-muted-foreground">
              Oriz has no AI server. Tools call these services straight from your browser, from the top of the
              list down. Features that handle personal data, files or money details skip services that may log
              prompts.
            </p>
            <AiSettingsClient />
          </section>
          <section aria-labelledby="account" className="space-y-3">
            <h2 id="account" className={HEADING}>
              Account and sync
            </h2>
            <AccountCard />
            <GetAlerts />
          </section>
          <section aria-labelledby="display" className="space-y-3">
            <h2 id="display" className={HEADING}>
              Theme and sidebar
            </h2>
            <DisplayCard />
          </section>
          <section aria-labelledby="privacy" className="space-y-3">
            <h2 id="privacy" className={HEADING}>
              Ads and privacy
            </h2>
            <PrivacyCard />
          </section>
        </div>
      </AuthArea>
    </>
  );
}
