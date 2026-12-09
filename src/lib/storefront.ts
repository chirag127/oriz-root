// Storefront data for the home, plans and llms.txt pages.
// The tool directory reads src/tools/registry.ts when another agent has created it;
// until then the glob is empty and only the sections are shown.
import { PRIMARY_NAV, type NavItem } from './site';

export interface DirectoryTool {
  readonly title: string;
  readonly href: string;
  readonly description: string;
  readonly group: string;
}

export interface DirectoryGroup {
  readonly group: string;
  readonly tools: readonly DirectoryTool[];
}

export interface SectionEntry extends NavItem {
  readonly summary: string;
}

export interface DonationTier {
  readonly id: string;
  readonly name: string;
  readonly cadence: string;
  /** Suggested amount in rupees; null means any amount. */
  readonly suggestedRupees: number | null;
  readonly perks: readonly string[];
}

export const SECTION_SUMMARIES: Readonly<Record<string, string>> = {
  Tools: 'Calculators, converters and checkers that run in your browser.',
  Guides: 'Plain-language guides on money, tax and daily paperwork.',
  Data: 'Open datasets with official sources, dates and download links.',
  Cards: 'Credit card comparisons with dated devaluation history.',
  AI: 'Ask questions about any page with a free AI chat.',
  Plans: 'Support Oriz and get recognition perks.',
  Help: 'Answers to common questions and a glossary of terms.',
};

/** Every section except Plans (Plans has its own block at the top of the home page), plus Help. */
export function sectionDirectory(): SectionEntry[] {
  const sections = PRIMARY_NAV.filter(item => item.label !== 'Plans').map(item => ({
    ...item,
    summary: SECTION_SUMMARIES[item.label] ?? '',
  }));
  return [...sections, { label: 'Help', href: '/help/', summary: SECTION_SUMMARIES.Help ?? '' }];
}

/**
 * Recognition perks only. No goods or services are given in return, so a donation stays a gift.
 * Suggested amounts are suggestions; any amount is welcome on every channel.
 */
export const DONATION_TIERS: readonly DonationTier[] = [
  {
    id: 'reader',
    name: 'Reader',
    cadence: 'One time',
    suggestedRupees: null,
    perks: ['Your name on the supporters wall, only if you ask for it.', 'A thank-you email from the maintainer.'],
  },
  {
    id: 'supporter',
    name: 'Supporter',
    cadence: 'Monthly',
    suggestedRupees: 100,
    perks: [
      'Everything in Reader.',
      'Early preview links to new tools before they are announced.',
      'A vote on which tool or guide we build next.',
    ],
  },
  {
    id: 'patron',
    name: 'Patron',
    cadence: 'Monthly',
    suggestedRupees: 1000,
    perks: [
      'Everything in Supporter.',
      'Your name, or your project name, in the credits on the About page.',
      'A short note every quarter on what your money paid for.',
    ],
  },
];

/** Names of supporters who asked to be listed. Empty until the first opt-in. */
export const SUPPORTERS: readonly string[] = [];

export function formatRupees(amount: number): string {
  return `Rs ${amount.toLocaleString('en-IN')}`;
}

function pickString(obj: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function normalizeHref(raw: string): string | undefined {
  if (!raw.startsWith('/') || raw.startsWith('//')) return undefined;
  const [path = '', hash] = raw.split('#');
  const last = path.split('/').pop() ?? '';
  const withSlash = path.endsWith('/') || last.includes('.') ? path : `${path}/`;
  return hash === undefined ? withSlash : `${withSlash}#${hash}`;
}

function groupLabel(id: string): string {
  if (id.toLowerCase() === 'india-id') return 'India ID';
  const spaced = id.replace(/[-_]+/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Other';
}

function toTool(item: unknown): DirectoryTool | undefined {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return undefined;
  const obj = item as Record<string, unknown>;
  const title = pickString(obj, ['title', 'name', 'label']);
  const rawHref = pickString(obj, ['href', 'path', 'url']);
  if (!title || !rawHref) return undefined;
  const href = normalizeHref(rawHref);
  if (!href) return undefined;
  const fromHref = /^\/tools\/([^/]+)\//.exec(href)?.[1];
  const explicitLabel = pickString(obj, ['groupLabel', 'groupTitle']);
  const groupId = pickString(obj, ['group', 'category', 'section']) ?? fromHref ?? 'other';
  return {
    title,
    href,
    description: pickString(obj, ['description', 'summary', 'lead']) ?? '',
    group: explicitLabel ?? groupLabel(groupId),
  };
}

/**
 * Reads any registry module shape: exported arrays of tools, or exported objects whose
 * values are arrays of tools. Keeps only internal links and drops duplicates by href.
 */
export function normalizeRegistry(mod: unknown): DirectoryTool[] {
  if (!mod || typeof mod !== 'object') return [];
  const items: unknown[] = [];
  for (const value of Object.values(mod as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      items.push(...value);
    } else if (value && typeof value === 'object') {
      for (const inner of Object.values(value as Record<string, unknown>)) {
        if (Array.isArray(inner)) items.push(...inner);
      }
    }
  }
  const seen = new Set<string>();
  const tools: DirectoryTool[] = [];
  for (const item of items) {
    const tool = toTool(item);
    if (tool && !seen.has(tool.href)) {
      seen.add(tool.href);
      tools.push(tool);
    }
  }
  return tools;
}

export function groupTools(tools: readonly DirectoryTool[]): DirectoryGroup[] {
  const map = new Map<string, DirectoryTool[]>();
  for (const tool of tools) {
    const list = map.get(tool.group) ?? [];
    list.push(tool);
    map.set(tool.group, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([group, list]) => ({ group, tools: [...list].sort((a, b) => a.title.localeCompare(b.title, 'en')) }));
}

/** Loads the tool registry at build time if it exists. */
export function loadToolDirectory(): DirectoryTool[] {
  const modules = import.meta.glob('../tools/registry.ts', { eager: true });
  return normalizeRegistry({ all: Object.values(modules).flatMap(mod => normalizeRegistry(mod)) });
}
