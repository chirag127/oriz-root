// Single source of truth for Oriz navigation, mega menus, command palette routes and footer links.
// Every internal route ends with "/" (trailingSlash: 'always').

export interface NavLinkItem {
  readonly label: string;
  readonly href: string;
  readonly description?: string;
  readonly keywords?: readonly string[];
}

export interface NavGroup {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly description: string;
  readonly items: readonly NavLinkItem[];
}

export const TOOLS_NAV_ITEMS: readonly NavLinkItem[] = [
  {
    label: 'Finance',
    href: '/tools/finance/',
    description: 'SIP, EMI, FD, PPF, EPF, NPS, income tax, HRA and GST calculators.',
    keywords: ['sip', 'emi', 'tax', 'gst', 'fd', 'ppf', 'epf', 'nps', 'loan', 'calculator'],
  },
  {
    label: 'Developer',
    href: '/tools/dev/',
    description: 'JSON, YAML, regex, diff, hash, JWT, UUID, QR, colour and cron tools.',
    keywords: ['json', 'yaml', 'regex', 'diff', 'hash', 'jwt', 'uuid', 'qr', 'cron', 'base64'],
  },
  {
    label: 'PDF and files',
    href: '/tools/files/',
    description: 'Merge, split and compress PDFs, resize images and format text locally.',
    keywords: ['pdf', 'merge', 'split', 'compress', 'image', 'resize', 'convert', 'contrast'],
  },
  {
    label: 'India',
    href: '/tools/finance/#cat-tax',
    description: 'Income tax TY 2026-27, HRA, gratuity, GST and Indian savings calculators.',
    keywords: ['india', 'income tax', 'hra', 'gratuity', 'gst', 'ssy', 'ppf', 'epf'],
  },
] as const;

export const BLOG_HUBS: readonly NavLinkItem[] = [
  {
    label: 'Money',
    href: '/blog/money/',
    description: 'Saving, investing, tax, banking and credit in India.',
    keywords: ['finance', 'tax', 'investing', 'savings', 'banking'],
  },
  {
    label: 'Work and business',
    href: '/blog/work-and-business/',
    description: 'Careers, salaries, freelancing, GST and small business basics.',
    keywords: ['career', 'salary', 'freelance', 'business', 'gst'],
  },
  {
    label: 'Tech',
    href: '/blog/tech/',
    description: 'Software, privacy, security and everyday digital tools.',
    keywords: ['software', 'privacy', 'security', 'internet', 'dev'],
  },
  {
    label: 'Government and law',
    href: '/blog/government-and-law/',
    description: 'IDs, paperwork, consumer rights and public services.',
    keywords: ['pan', 'aadhaar', 'passport', 'law', 'rights', 'government'],
  },
  {
    label: 'Learning',
    href: '/blog/learning/',
    description: 'Study skills, exams, courses and plain-language explainers.',
    keywords: ['study', 'exams', 'education', 'skills'],
  },
  {
    label: 'Health',
    href: '/blog/health/',
    description: 'Preventive care, health insurance and practical wellness guides.',
    keywords: ['medical', 'insurance', 'wellness', 'fitness'],
  },
  {
    label: 'Family',
    href: '/blog/family/',
    description: 'Household planning, parenting, elder care and shared finances.',
    keywords: ['parenting', 'household', 'elder care', 'marriage'],
  },
  {
    label: 'Home, land and planet',
    href: '/blog/home-land-and-planet/',
    description: 'Renting, buying property, utilities, energy and climate.',
    keywords: ['rent', 'property', 'home', 'energy', 'climate', 'land'],
  },
  {
    label: 'Lifestyle and leisure',
    href: '/blog/lifestyle-and-leisure/',
    description: 'Travel, hobbies, media and everyday living.',
    keywords: ['travel', 'hobbies', 'leisure', 'daily life'],
  },
] as const;

export const MEGA_MENUS: readonly NavGroup[] = [
  {
    id: 'tools',
    label: 'Tools',
    href: '/tools/',
    description: 'Browse all in-browser calculators, converters and utilities.',
    items: TOOLS_NAV_ITEMS,
  },
  {
    id: 'blog',
    label: 'Blog',
    href: '/blog/',
    description: 'Plain-language guides across nine everyday topics.',
    items: BLOG_HUBS,
  },
] as const;

export const DIRECT_HEADER_NAV: readonly NavLinkItem[] = [
  {
    label: 'Data',
    href: '/data/',
    description: 'Open reference datasets with official sources and JSON/CSV downloads.',
    keywords: ['datasets', 'ifsc', 'rbi', 'tax slabs', 'http', 'mime'],
  },
  {
    label: 'Cards',
    href: '/cards/',
    description: 'Compare Indian credit, debit, prepaid and forex cards.',
    keywords: ['credit card', 'debit card', 'compare', 'issuers', 'rewards', 'lounge'],
  },
  {
    label: 'AI',
    href: '/ai/',
    description: 'Ask questions about any page with free browser-side AI chat.',
    keywords: ['chat', 'assistant', 'llm', 'puter', 'byok'],
  },
  {
    label: 'Help',
    href: '/help/',
    description: 'Answers to common questions and a plain-language glossary.',
    keywords: ['faq', 'glossary', 'support', 'questions'],
  },
] as const;

export const DATA_AND_CARDS_ROUTES: readonly NavLinkItem[] = [
  {
    label: 'Indian bank codes (IFSC)',
    href: '/data/bank-codes/',
    description: 'Four-letter bank codes with UPI, ACH, NACH and APBS support.',
    keywords: ['ifsc', 'bank', 'upi', 'micr'],
  },
  {
    label: 'Income tax slabs',
    href: '/data/income-tax-slabs/',
    description: 'New and old tax regime slabs for individuals in India.',
    keywords: ['tax', '115bac', 'slabs', 'assessment year'],
  },
  {
    label: 'RBI policy rates',
    href: '/data/rbi-policy-rates/',
    description: 'Repo rate, SDF, MSF, bank rate, CRR and SLR.',
    keywords: ['rbi', 'repo', 'crr', 'slr', 'rates'],
  },
  {
    label: 'HTTP status codes',
    href: '/data/http-status-codes/',
    description: 'Standard HTTP response codes and meanings.',
    keywords: ['http', 'status', '404', '500', 'rest'],
  },
  {
    label: 'Media types (MIME)',
    href: '/data/media-types/',
    description: 'Common MIME types and file extensions.',
    keywords: ['mime', 'content-type', 'media'],
  },
  {
    label: 'Compare cards',
    href: '/cards/compare/',
    description: 'Compare 2 to 4 Indian cards side by side.',
    keywords: ['compare', 'cards', 'side by side'],
  },
  {
    label: 'Card issuers',
    href: '/cards/issuers/',
    description: 'Browse cards grouped by bank and issuer.',
    keywords: ['banks', 'issuers', 'hdfc', 'sbi', 'icici', 'axis'],
  },
  {
    label: 'All cards list',
    href: '/cards/all/1/',
    description: 'Complete paginated card catalogue.',
    keywords: ['all cards', 'directory'],
  },
] as const;

export const SITE_PAGES_NAV: readonly NavLinkItem[] = [
  { label: 'Home', href: '/', description: 'Oriz home page and directory.' },
  { label: 'Plans and support', href: '/plans/', description: 'Supporter tiers and ways to give.' },
  { label: 'Glossary', href: '/help/glossary/', description: 'Plain-language definitions of common terms.' },
  { label: 'About', href: '/about/', description: 'How Oriz is built and funded.' },
  { label: 'Contact', href: '/contact/', description: 'Email addresses for support, privacy and cards.' },
  { label: 'Legal', href: '/legal/', description: 'Privacy, terms, cookies, disclaimers and grievance policies.' },
] as const;

export const FOOTER_COLUMNS: ReadonlyArray<{
  readonly id: string;
  readonly heading: string;
  readonly links: readonly NavLinkItem[];
}> = [
  {
    id: 'footer-explore',
    heading: 'Explore',
    links: [
      { label: 'All tools', href: '/tools/' },
      { label: 'Finance calculators', href: '/tools/finance/' },
      { label: 'Developer tools', href: '/tools/dev/' },
      { label: 'PDF and file tools', href: '/tools/files/' },
      { label: 'Blog and guides', href: '/blog/' },
      { label: 'Open datasets', href: '/data/' },
      { label: 'Cards', href: '/cards/' },
      { label: 'Compare cards', href: '/cards/compare/' },
      { label: 'AI chat', href: '/ai/' },
      { label: 'Search', href: '/search/' },
    ],
  },
  {
    id: 'footer-company',
    heading: 'Oriz',
    links: [
      { label: 'Plans and support', href: '/plans/' },
      { label: 'About', href: '/about/' },
      { label: 'Contact', href: '/contact/' },
      { label: 'Help centre', href: '/help/' },
      { label: 'Glossary', href: '/help/glossary/' },
    ],
  },
  {
    id: 'footer-legal',
    heading: 'Legal',
    links: [
      { label: 'Privacy', href: '/legal/privacy/' },
      { label: 'Terms', href: '/legal/terms/' },
      { label: 'Cookies', href: '/legal/cookies/' },
      { label: 'Finance disclaimer', href: '/legal/finance-disclaimer/' },
      { label: 'Accessibility', href: '/legal/accessibility/' },
      { label: 'Grievance', href: '/legal/grievance/' },
      { label: 'Disclosures', href: '/legal/disclosures/' },
      { label: 'Data rights', href: '/legal/data-rights/' },
      { label: 'Security', href: '/legal/security/' },
    ],
  },
] as const;

export interface CommandGroupData {
  readonly heading: string;
  readonly items: readonly NavLinkItem[];
}

export function getCommandGroups(authOn: boolean): CommandGroupData[] {
  const mainItems: NavLinkItem[] = [
    ...SITE_PAGES_NAV.slice(0, 1),
    { label: 'Tools', href: '/tools/', description: 'All in-browser tools.' },
    { label: 'Blog', href: '/blog/', description: 'Plain-language guides across nine hubs.' },
    ...DIRECT_HEADER_NAV,
    ...SITE_PAGES_NAV.slice(1),
    ...(authOn ? [{ label: 'Account / Sign in', href: '/account/', description: 'Optional sync account.' }] : []),
  ];

  return [
    {
      heading: 'Search',
      items: [
        {
          label: 'Search the site',
          href: '/search/',
          description: 'Full-text search across tools, guides and data.',
          keywords: ['find', 'search', 'pagefind', 'query'],
        },
      ],
    },
    {
      heading: 'Main sections',
      items: mainItems,
    },
    {
      heading: 'Tools',
      items: TOOLS_NAV_ITEMS,
    },
    {
      heading: 'Blog hubs',
      items: BLOG_HUBS,
    },
    {
      heading: 'Data and cards',
      items: DATA_AND_CARDS_ROUTES,
    },
  ];
}
