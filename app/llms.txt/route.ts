import { createLlmsTxtResponse } from '@chirag127/seo';
import { getDatasets } from '@/lib/data/registry';
import { datasetPath } from '@/lib/data/schema';
import { APPS, HUBS, hubHref, SITE } from '@/lib/site';

export const dynamic = 'force-static';

export function GET() {
  const datasets = getDatasets();
  return createLlmsTxtResponse({
    name: SITE.name,
    tagline: SITE.tagline,
    siteUrl: SITE.url,
    intro: [
      'Oriz is an open-source (MIT) collection of static web apps and India-first guide hubs hosted on Cloudflare Workers.',
      'Calculators, document tools, image tools and converters run locally in the browser.',
    ],
    sections: [
      {
        heading: 'Tool apps (10)',
        entries: APPS.map((app) => ({ label: app.name, href: app.href, summary: app.summary })),
      },
      {
        heading: 'Guide hubs (16)',
        entries: HUBS.map((hub) => ({ label: hub.name, href: hubHref(hub.slug), summary: hub.summary })),
      },
      {
        heading: 'Open datasets',
        entries: datasets.map((d) => ({
          label: d.title,
          href: datasetPath(d.slug),
          summary: `${d.category}, checked ${d.checked}, JSON and CSV downloads.`,
        })),
      },
    ],
    optional: [
      { label: 'Tool directory', href: '/tools/', summary: 'Full list of Oriz tool apps.' },
      { label: 'Guide index', href: '/blog/', summary: 'All 16 India-first blog hubs.' },
      { label: 'Settings', href: '/settings/', summary: 'Account, theme, ads and privacy settings.' },
      { label: 'AI settings', href: '/settings/#ai', summary: 'Client-side AI chain and BYOK keys.' },
      { label: 'Help centre', href: '/help/', summary: 'Frequently asked questions.' },
      {
        label: 'Glossary',
        href: '/help/glossary/',
        summary: 'Plain definitions of money, tax and web terms.',
      },
      { label: 'About', href: '/about/', summary: 'How Oriz is built and funded.' },
      {
        label: 'Privacy policy',
        href: '/privacy/',
        summary: 'DPDP Act 2023 privacy notice covering all apps.',
      },
      { label: 'Terms of use', href: '/terms/', summary: 'Terms for using Oriz.' },
      {
        label: 'Legal and disclaimers',
        href: '/legal/',
        summary: 'Finance, health, law, AI and ad disclosures.',
      },
      { label: 'Support plans', href: '/support/', summary: 'Voluntary reader support tiers.' },
      { label: 'Sitemap index', href: '/sitemap.xml', summary: 'Index of every app and hub sitemap.' },
    ],
  });
}
