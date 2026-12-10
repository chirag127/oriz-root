// Single source of truth for the oriz.in umbrella: the 10 tool apps, the 16 blog hubs and site facts.
// Every internal link ends with "/" (trailingSlash: true). App and hub folders are separate Workers on
// path routes under oriz.in, so links to them are plain <a> links (full page loads), not next/link.

export const SITE = {
  name: 'Oriz',
  url: 'https://oriz.in',
  tagline: 'Free tools, guides and open data for India. The tools run in your browser.',
  description:
    'Oriz is a free, open-source set of browser tools for documents, images, text, code, money, markets, cards, learning, design and play, plus 16 India-first guide hubs.',
  locale: 'en_IN',
  repo: 'https://github.com/chirag127/oriz-site-in',
  owner: 'Chirag Singhal',
} as const;

export interface ToolLink {
  readonly title: string;
  readonly href: string;
}

export interface AppEntry {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly summary: string;
  /** Tool pages that exist today. Empty means only the app home is linked. */
  readonly tools: readonly ToolLink[];
}

const pdf = (slug: string, title: string): ToolLink => ({ title, href: `/pdf/${slug}/` });

/** The 10 tool apps (grill round 14 URL map, round 20 drops the separate AI app). */
export const APPS: readonly AppEntry[] = [
  {
    id: 'documents',
    name: 'Documents',
    href: '/pdf/',
    summary: 'PDF tools, GST invoice generator and ATS resume builder.',
    tools: [
      pdf('merge', 'Merge PDF'),
      pdf('split', 'Split PDF'),
      pdf('compress', 'Compress PDF'),
      pdf('pdf-to-images', 'PDF to images'),
      pdf('images-to-pdf', 'Images to PDF'),
      pdf('rotate', 'Rotate PDF pages'),
      pdf('reorder', 'Reorder PDF pages'),
      pdf('delete-pages', 'Delete PDF pages'),
      pdf('extract-pages', 'Extract PDF pages'),
      pdf('extract-text', 'Extract text from PDF'),
      pdf('extract-images', 'Extract images from PDF'),
      pdf('encrypt', 'Password protect PDF'),
      pdf('decrypt', 'Remove PDF password'),
      { title: 'Invoice generator', href: '/invoice/' },
      { title: 'Resume builder', href: '/resume/' },
    ],
  },
  {
    id: 'images',
    name: 'Images',
    href: '/images/',
    summary: 'Compress, resize, convert and crop photos, exam photo sizes and QR codes.',
    tools: [],
  },
  {
    id: 'text',
    name: 'Text',
    href: '/text/',
    summary: 'Word counter, case converter, diff, Markdown, text to speech and Indic text.',
    tools: [],
  },
  {
    id: 'dev-tools',
    name: 'Developer tools',
    href: '/dev-tools/',
    summary: 'JSON, regex, hash, JWT, cron, UUID, Base64 and diagram tools.',
    tools: [],
  },
  {
    id: 'money',
    name: 'Money',
    href: '/money/',
    summary: 'Income tax, SIP, EMI, FD, PPF, EPF, NPS, HRA and goal calculators.',
    tools: [],
  },
  {
    id: 'markets',
    name: 'Markets',
    href: '/markets/',
    summary: 'IPO calendar, market mood, XIRR, fund overlap and broker comparison.',
    tools: [],
  },
  {
    id: 'cards',
    name: 'Cards',
    href: '/cards/',
    summary: 'Compare Indian credit, debit, prepaid and forex cards, with dated terms.',
    tools: [],
  },
  {
    id: 'learning',
    name: 'Learning',
    href: '/learning/',
    summary: 'NCERT books, chapter quizzes, flashcards and mock tests.',
    tools: [],
  },
  {
    id: 'design',
    name: 'Design',
    href: '/design/',
    summary: 'Colour palettes, contrast checks, gradients, type scales and brand kits.',
    tools: [],
  },
  {
    id: 'play',
    name: 'Play',
    href: '/play/',
    summary: 'Word games, puzzles, story dice and classic games with a local computer player.',
    tools: [],
  },
];

export interface HubEntry {
  readonly slug: string;
  readonly name: string;
  readonly summary: string;
  /** "Your money or your life" topic: primary sources, last-checked dates and a disclaimer on every post. */
  readonly ymyl: boolean;
}

/** The 16 blog hubs (grill round 20, hub set A). Each hub is its own Worker at /blog/<slug>/. */
export const HUBS: readonly HubEntry[] = [
  {
    slug: 'invest',
    name: 'Investing',
    summary: 'Mutual funds, stocks, gold, bonds and financial planning.',
    ymyl: true,
  },
  {
    slug: 'tax',
    name: 'Tax',
    summary: 'Income tax under the 2025 Act, capital gains, TDS, ITR and NRI tax.',
    ymyl: true,
  },
  {
    slug: 'banking',
    name: 'Banking',
    summary: 'Accounts, deposits, credit cards, credit scores, UPI and insurance.',
    ymyl: true,
  },
  {
    slug: 'careers',
    name: 'Careers',
    summary: 'Salary and CTC, job search, offers, workplace rights and growth.',
    ymyl: false,
  },
  {
    slug: 'business',
    name: 'Business',
    summary: 'GST for sellers, setup and compliance, selling online and creators.',
    ymyl: false,
  },
  {
    slug: 'tech',
    name: 'Tech',
    summary: 'Phones, computers, privacy and security, scams and smart buying.',
    ymyl: false,
  },
  {
    slug: 'ai',
    name: 'AI',
    summary: 'AI assistants, coding agents, local AI, prompts, media and pricing.',
    ymyl: false,
  },
  {
    slug: 'gov',
    name: 'Government and law',
    summary: 'IDs and documents, schemes, consumer rights, RTI and NRI life.',
    ymyl: true,
  },
  {
    slug: 'learn',
    name: 'Learning',
    summary: 'Exams, study skills, science and space, books and reading.',
    ymyl: false,
  },
  {
    slug: 'health',
    name: 'Health',
    summary: 'Healthcare access and costs, mental health, nutrition and fitness.',
    ymyl: true,
  },
  {
    slug: 'family',
    name: 'Family',
    summary: 'Family money, pregnancy and babies, kids, marriage and senior care.',
    ymyl: false,
  },
  {
    slug: 'home',
    name: 'Home and land',
    summary: 'Buying and renting, land records, home improvement, farming and climate.',
    ymyl: false,
  },
  {
    slug: 'food',
    name: 'Food',
    summary: 'Technique, Indian regional cooking, labels and safety, kitchen gear.',
    ymyl: false,
  },
  {
    slug: 'travel',
    name: 'Travel and vehicles',
    summary: 'Cars, driving, India travel, international trips and travel rewards.',
    ymyl: false,
  },
  {
    slug: 'style',
    name: 'Style',
    summary: 'Clothing and fit, skincare, hair, grooming, jewellery and shopping.',
    ymyl: false,
  },
  {
    slug: 'leisure',
    name: 'Leisure',
    summary: 'Movies and TV, music, games, photography and collecting.',
    ymyl: false,
  },
];

export function hubHref(slug: string): string {
  return `/blog/${slug}/`;
}

/** Post URL inside a hub Worker: the hub is served with basePath /blog/<hub>. */
export function postHref(hub: string, slug: string): string {
  return `/blog/${hub}/${slug}/`;
}

/** Tools highlighted on the home page. Only pages that exist today are listed. */
export const TOP_TOOLS: readonly ToolLink[] = [
  { title: 'Merge PDF', href: '/pdf/merge/' },
  { title: 'Compress PDF', href: '/pdf/compress/' },
  { title: 'Images to PDF', href: '/pdf/images-to-pdf/' },
  { title: 'Split PDF', href: '/pdf/split/' },
  { title: 'Invoice generator', href: '/invoice/' },
  { title: 'Resume builder', href: '/resume/' },
];

export interface ContactAddress {
  readonly role: string;
  readonly user: string;
  readonly note: string;
}

export const CONTACT_ADDRESSES: readonly ContactAddress[] = [
  { role: 'General', user: 'hello', note: 'Questions and feedback.' },
  { role: 'Support', user: 'support', note: 'Bug reports and tool help.' },
  { role: 'Privacy', user: 'privacy', note: 'DPDP data requests and grievances.' },
  { role: 'Security', user: 'security', note: 'Vulnerability reports.' },
  { role: 'Legal', user: 'legal', note: 'Legal notices and takedown requests.' },
];

export function absoluteUrl(path: string): string {
  return new URL(path.startsWith('/') ? path : `/${path}`, SITE.url).href;
}
