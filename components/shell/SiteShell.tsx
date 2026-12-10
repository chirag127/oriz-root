// Server component: builds the root navigation and footer at build time from lib/site.ts.
import type { SiteNav } from '@chirag127/layout';
import type { ReactNode } from 'react';
import { APPS, HUBS, hubHref, SITE } from '@/lib/site';
import { OrizShell } from './OrizShell';

const NAV: SiteNav = {
  label: 'Oriz directory',
  items: [
    { title: 'Home', href: '/' },
    { title: 'All tools', href: '/tools/' },
    { title: 'All blog hubs', href: '/blog/' },
    { title: 'Open datasets', href: '/data/' },
  ],
  groups: [
    {
      title: '10 Tool apps',
      defaultOpen: true,
      hub: { title: 'Browse all tools', href: '/tools/' },
      items: APPS.map((app) => ({ title: app.name, href: app.href })),
    },
    {
      title: '16 Blog hubs',
      defaultOpen: false,
      hub: { title: 'Browse all 16 hubs', href: '/blog/' },
      items: HUBS.map((hub) => ({ title: hub.name, href: hubHref(hub.slug) })),
    },
    {
      title: 'Settings',
      defaultOpen: false,
      items: [
        { title: 'Account and preferences', href: '/settings/' },
        { title: 'AI settings', href: '/settings/ai/' },
      ],
    },
  ],
  bottomItems: [
    { title: 'Help centre', href: '/help/' },
    { title: 'Support Oriz', href: '/support/' },
    { title: 'About', href: '/about/' },
    { title: 'Privacy', href: '/privacy/' },
    { title: 'Legal and disclaimers', href: '/legal/' },
  ],
};

const BRAND_ICON = (
  <span
    className="grid size-7 place-items-center rounded-md bg-primary text-xs font-bold tracking-tight text-primary-foreground"
    aria-hidden="true"
  >
    OZ
  </span>
);

interface SiteShellProps {
  readonly children: ReactNode;
}

export function SiteShell({ children }: SiteShellProps) {
  const year = new Date().getFullYear();
  return (
    <OrizShell
      nav={NAV}
      brandIcon={BRAND_ICON}
      copyright={`© ${year} ${SITE.name} by ${SITE.owner}. Open source (MIT).`}
      footer={{
        brandName: SITE.name,
        tagline: SITE.tagline,
        columns: [
          {
            title: 'Explore',
            items: [
              { title: 'Tool directory', href: '/tools/' },
              { title: '16 Blog hubs', href: '/blog/' },
              { title: 'Open datasets', href: '/data/' },
              { title: 'Card comparisons', href: '/cards/' },
              { title: 'AI settings', href: '/settings/ai/' },
            ],
          },
          {
            title: 'Oriz',
            items: [
              { title: 'About', href: '/about/' },
              { title: 'Support plans', href: '/support/' },
              { title: 'Help centre', href: '/help/' },
              { title: 'Glossary', href: '/help/glossary/' },
              { title: 'Contact', href: '/contact/' },
            ],
          },
          {
            title: 'Legal',
            items: [
              { title: 'Privacy policy', href: '/privacy/' },
              { title: 'Terms of use', href: '/terms/' },
              { title: 'Disclaimers hub', href: '/legal/' },
              { title: 'Your data rights', href: '/legal/data-rights/' },
              { title: 'Grievance redressal', href: '/legal/grievance/' },
              { title: 'Source code (MIT)', href: SITE.repo },
            ],
          },
        ],
      }}
    >
      {children}
    </OrizShell>
  );
}
