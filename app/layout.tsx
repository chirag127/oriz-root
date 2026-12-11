import { adsInitScript } from '@chirag127/ads';
import { consentInitScript } from '@chirag127/consent';
import { themeInitScript } from '@chirag127/layout';
import { buildMetadata, JsonLd, organizationJsonLd, webSiteJsonLd } from '@chirag127/seo';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SiteShell } from '@/components/shell/SiteShell';
import { SEO_SITE } from '@/lib/seo';
import { SITE } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = buildMetadata({ site: SEO_SITE });

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  colorScheme: 'light dark',
};

const ROOT_JSON_LD = [
  organizationJsonLd({
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/pwa-512.png`,
    sameAs: [SITE.repo],
  }),
  webSiteJsonLd({
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    inLanguage: 'en-IN',
  }),
];

// Runs in <head> before first paint: theme class, ads-off mark and the consent bar mark (data-consent).
const HEAD_INIT_SCRIPT = `${themeInitScript};${adsInitScript};${consentInitScript}`;

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: theme, ad-preference and consent init scripts prevent flash and shift */}
        <script dangerouslySetInnerHTML={{ __html: HEAD_INIT_SCRIPT }} />
        <JsonLd data={ROOT_JSON_LD} />
      </head>
      <body className="min-h-svh antialiased">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
