import { Bot } from 'lucide-react';
import type { Metadata } from 'next';
import { AccountCard, AuthArea } from '@/components/settings/AuthArea';
import { PreferencesCard } from '@/components/settings/PreferencesCard';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Settings',
  description: 'Account, sync, theme, ads and privacy settings shared by every Oriz app.',
  path: '/settings/',
  noindex: true,
});

export default function SettingsPage() {
  return (
    <>
      <PageIntro
        title="Settings"
        lead="One place for every Oriz app. These settings apply to all of oriz.in in this browser."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings/' },
        ]}
      />
      <AuthArea>
        <div className="grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="settings-ai" className="space-y-3">
            <h2 id="settings-ai" className="text-xl font-semibold tracking-tight">
              AI
            </h2>
            <SmartLink
              href="/settings/ai/"
              className="oriz-card-link flex items-start gap-3 rounded-xl border bg-card p-5"
            >
              <Bot className="mt-0.5 size-5" aria-hidden="true" />
              <span className="space-y-1">
                <span className="block font-medium">AI settings</span>
                <span className="block text-sm text-muted-foreground">
                  Order the free, on-device and own-key providers, add keys, pick models and see usage.
                </span>
              </span>
            </SmartLink>
          </section>
          <section aria-labelledby="settings-account" className="space-y-3">
            <h2 id="settings-account" className="text-xl font-semibold tracking-tight">
              Account
            </h2>
            <AccountCard />
          </section>
          <section aria-labelledby="settings-prefs" className="space-y-3 lg:col-span-2">
            <h2 id="settings-prefs" className="text-xl font-semibold tracking-tight">
              Display, ads and privacy
            </h2>
            <PreferencesCard />
          </section>
        </div>
      </AuthArea>
    </>
  );
}
