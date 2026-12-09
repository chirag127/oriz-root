export interface NavItem {
  readonly label: string;
  readonly href: string;
}

export interface ContactAddress {
  readonly role: string;
  readonly user: string;
  readonly domain: string;
  readonly note: string;
}

export const SITE = {
  name: 'Oriz',
  domain: 'oriz.in',
  url: 'https://oriz.in',
  tagline: 'Free tools, guides, data and card comparisons for India.',
  language: 'en',
  locale: 'en_IN',
  defaultOgImage: '/og-default.png',
  giscusRepo: 'oriz-co/oriz-support',
} as const;

export const PRIMARY_NAV: readonly NavItem[] = [
  { label: 'Tools', href: '/tools/' },
  { label: 'Guides', href: '/blog/' },
  { label: 'Data', href: '/data/' },
  { label: 'Cards', href: '/cards/' },
  { label: 'AI', href: '/ai/' },
  { label: 'Plans', href: '/plans/' },
] as const;

export const LEGAL_NAV: readonly NavItem[] = [
  { label: 'About', href: '/about/' },
  { label: 'Contact', href: '/contact/' },
  { label: 'Help', href: '/help/' },
  { label: 'Privacy', href: '/legal/privacy/' },
  { label: 'Terms', href: '/legal/terms/' },
  { label: 'Cookies', href: '/legal/cookies/' },
  { label: 'Finance disclaimer', href: '/legal/finance-disclaimer/' },
  { label: 'Accessibility', href: '/legal/accessibility/' },
  { label: 'Grievance', href: '/legal/grievance/' },
  { label: 'Disclosures', href: '/legal/disclosures/' },
  { label: 'Data rights', href: '/legal/data-rights/' },
  { label: 'Security', href: '/legal/security/' },
] as const;

export const CONTACT_ADDRESSES: readonly ContactAddress[] = [
  { role: 'General', user: 'hello', domain: 'oriz.in', note: 'General questions and feedback.' },
  { role: 'Support', user: 'support', domain: 'oriz.in', note: 'Bug reports and tool help.' },
  { role: 'Privacy', user: 'privacy', domain: 'oriz.in', note: 'DPDP data-rights and privacy requests.' },
  { role: 'Security', user: 'security', domain: 'oriz.in', note: 'Vulnerability reports.' },
  { role: 'Legal', user: 'legal', domain: 'oriz.in', note: 'Legal notices and takedowns.' },
  { role: 'Cards', user: 'cards', domain: 'oriz.in', note: 'Card corrections and devaluation tips.' },
  { role: 'Sponsors', user: 'sponsors', domain: 'oriz.in', note: 'Newsletter and guide sponsorships.' },
  { role: 'Press', user: 'press', domain: 'oriz.in', note: 'Media and press enquiries.' },
] as const;

export function isTruthyFlag(value: string | undefined): boolean {
  return value === 'true' || value === '1';
}

export function isAdsEnabled(envValue: string | undefined): boolean {
  return isTruthyFlag(envValue);
}

/**
 * Lightly obfuscates a mailto href using numeric character references for `@` and `.`
 * so naive scrapers miss it while browsers and assistive tech read the real link.
 */
export function buildMailtoDisplay(user: string, domain: string): string {
  return `${user} [at] ${domain}`;
}

export function buildMailtoHref(user: string, domain: string): string {
  return `mailto:${user}@${domain}`;
}

export function isNavItemActive(currentPathname: string, itemHref: string): boolean {
  const normalizedCurrent = currentPathname.endsWith('/') ? currentPathname : `${currentPathname}/`;
  const normalizedItem = itemHref.endsWith('/') ? itemHref : `${itemHref}/`;
  if (normalizedItem === '/') {
    return normalizedCurrent === '/';
  }
  return normalizedCurrent === normalizedItem || normalizedCurrent.startsWith(normalizedItem);
}
