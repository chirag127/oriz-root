'use client';

import { AdsProvider } from '@chirag127/ads';
import { Analytics, ConsentBar, ConsentSettingsButton, needsConsentBanner } from '@chirag127/consent';
import {
  SiteShell as KitShell,
  orizSections,
  orizSettingsHref,
  type SiteFooterProps,
  type SiteNav,
} from '@chirag127/layout';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { PUBLIC_ENV } from '@/lib/env';
import { ErrorReporting } from './ErrorReporting';
import { SmartLink } from './SmartLink';

const SECTIONS = orizSections('');
const SETTINGS_HREF = orizSettingsHref('');
const POSTHOG = PUBLIC_ENV.posthogKey
  ? { key: PUBLIC_ENV.posthogKey, host: PUBLIC_ENV.posthogHost }
  : undefined;
// "No banner until cookies are used": the bar exists only when an optional, consent-gated tool is configured.
const CONSENT_NEEDED = needsConsentBanner({
  gaId: PUBLIC_ENV.gaId,
  clarityId: PUBLIC_ENV.clarityId,
  posthog: POSTHOG,
});

interface OrizShellProps {
  readonly nav: SiteNav;
  readonly footer: Omit<SiteFooterProps, 'linkComponent' | 'bottom'>;
  readonly brandIcon: ReactNode;
  readonly copyright: string;
  readonly children: ReactNode;
}

export function OrizShell({ nav, footer, brandIcon, copyright, children }: OrizShellProps) {
  const pathname = usePathname() ?? '/';

  const footerBottom = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span>{copyright}</span>
      <div className="flex flex-wrap items-center gap-4">
        <ConsentSettingsButton className="rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Privacy choices
        </ConsentSettingsButton>
        <SmartLink
          href="/settings/"
          className="rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Settings
        </SmartLink>
      </div>
    </div>
  );

  return (
    <AdsProvider enabled={PUBLIC_ENV.adsEnabled} client={PUBLIC_ENV.adsenseClient}>
      <div className="oriz-shell">
        <KitShell
          brand={{ name: 'Oriz', href: '/', icon: brandIcon }}
          sections={SECTIONS}
          settingsHref={SETTINGS_HREF}
          nav={nav}
          currentPath={pathname}
          linkComponent={SmartLink}
          footer={{ ...footer, bottom: footerBottom }}
          search={{
            enabled: true,
            bundlePath: '/pagefind/',
            label: 'Search oriz.in...',
            placeholder: 'Search tools, hubs, datasets, help...',
          }}
          mainClassName="block"
        >
          {/* In the page flow at the top of the main content: it never covers anything. */}
          <ConsentBar
            needed={CONSENT_NEEDED}
            privacyHref="/privacy/"
            description="Optional analytics help us improve pages."
            className="-mx-4 -mt-6 border-b bg-muted text-foreground sm:-mx-6"
          />
          {children}
        </KitShell>
      </div>
      <Analytics
        cloudflareToken={PUBLIC_ENV.cfBeaconToken}
        ga4Id={PUBLIC_ENV.gaId}
        clarityId={PUBLIC_ENV.clarityId}
        posthog={POSTHOG}
      />
      <ErrorReporting />
    </AdsProvider>
  );
}
