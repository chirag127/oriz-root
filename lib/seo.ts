import { buildMetadata, type PageInput, type SiteConfig } from '@chirag127/seo';
import type { Metadata } from 'next';
import { SITE } from './site';

export const SEO_SITE: SiteConfig = {
  name: SITE.name,
  url: SITE.url,
  tagline: SITE.tagline,
  description: SITE.description,
  locale: SITE.locale,
  defaultOgImage: '/og-default.png',
  logoPath: '/pwa-512.png',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/pwa-192.png' }],
  },
  manifest: '/manifest.webmanifest',
};

export function pageMetadata(page: PageInput): Metadata {
  return buildMetadata({ site: SEO_SITE, page });
}
