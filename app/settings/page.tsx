import type { Metadata } from 'next';
import { GetAlerts } from '@/components/push/GetAlerts';
import { AccountCard, AuthArea } from '@/components/settings/AuthArea';
import { AiLinkCard, AppearanceCard, DataCard, PrivacyCard } from '@/components/settings/PreferencesCard';
import { SettingsForward } from '@/components/settings/SettingsForward';
import { PageIntro } from '@/components/shell/PageIntro';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Settings',
  description:
    'Account sync, theme, sidebar, ads, privacy and your settings file for every Oriz app. AI settings have their own page.',
  path: '/settings/',
  noindex: true,
});

const SECTIONS = [
  { id: 'account', label: 'Account and sync' },
  { id: 'ai', label: 'AI' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'privacy', label: 'Privacy and ads' },
  { id: 'data', label: 'Your data' },
] as const;

const HEADING = 'scroll-mt-6 text-xl font-semibold tracking-tight';

export default function SettingsPage() {
  return (
    <>
      <SettingsForward />
      <PageIntro
        title="Settings"
        lead="These settings apply to every Oriz app in this browser. Sign in to sync them to your own account."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings/' },
        ]}
      >
        <nav aria-label="Settings sections">
          <ul className="flex flex-wrap gap-2">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={s.id === 'ai' ? '#ai-link' : `#${s.id}`}
                  className="inline-flex h-11 items-center rounded-md border border-input bg-background px-4 text-base transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none"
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
          <section aria-labelledby="account" className="space-y-3">
            <h2 id="account" className={HEADING}>
              Account and sync
            </h2>
            <AccountCard />
            <GetAlerts />
          </section>
          <section aria-labelledby="ai-link" className="space-y-3">
            {/* The id is not "ai": an old /settings/#ai link forwards to /settings/ai/. */}
            <h2 id="ai-link" className={HEADING}>
              AI
            </h2>
            <AiLinkCard />
          </section>
          <section aria-labelledby="appearance" className="space-y-3">
            <h2 id="appearance" className={HEADING}>
              Appearance
            </h2>
            <AppearanceCard />
          </section>
          <section aria-labelledby="privacy" className="space-y-3">
            <h2 id="privacy" className={HEADING}>
              Privacy and ads
            </h2>
            <PrivacyCard />
          </section>
          <section aria-labelledby="data" className="space-y-3">
            <h2 id="data" className={HEADING}>
              Your data
            </h2>
            <DataCard />
          </section>
        </div>
      </AuthArea>
    </>
  );
}
