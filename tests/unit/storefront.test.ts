import { describe, expect, it } from 'vitest';
import {
  DONATION_TIERS,
  formatRupees,
  groupTools,
  loadToolDirectory,
  normalizeRegistry,
  sectionDirectory,
} from '../../src/lib/storefront';

describe('storefront directory', () => {
  it('lists every section except Plans, plus Help, with summaries', () => {
    const sections = sectionDirectory();
    expect(sections.map(s => s.label)).toEqual(['Tools', 'Guides', 'Data', 'Cards', 'AI', 'Help']);
    for (const s of sections) {
      expect(s.summary.length).toBeGreaterThan(0);
      expect(s.href.endsWith('/')).toBe(true);
    }
  });

  it('reads arrays and grouped objects from a registry module', () => {
    const tools = normalizeRegistry({
      TOOLS: [{ title: 'EMI calculator', href: '/tools/money/emi', description: 'Loan EMI.', group: 'money' }],
      default: { tax: [{ name: 'Old vs new regime', path: '/tools/tax/regime/' }] },
    });
    expect(tools).toEqual([
      { title: 'EMI calculator', href: '/tools/money/emi/', description: 'Loan EMI.', group: 'Money' },
      { title: 'Old vs new regime', href: '/tools/tax/regime/', description: '', group: 'Tax' },
    ]);
  });

  it('drops external, protocol-relative and script links, and duplicates', () => {
    const tools = normalizeRegistry({
      list: [
        { title: 'A', href: 'https://evil.example/' },
        { title: 'B', href: '//evil.example/' },
        { title: 'C', href: 'javascript:alert(1)' },
        { title: 'D', href: '/tools/india-id/pan/' },
        { title: 'D again', href: '/tools/india-id/pan/' },
        { href: '/tools/no-title/' },
        'not an object',
      ],
    });
    expect(tools.map(t => t.title)).toEqual(['D']);
    expect(tools[0]?.group).toBe('India ID');
  });

  it('returns nothing for empty or odd modules', () => {
    expect(normalizeRegistry(undefined)).toEqual([]);
    expect(normalizeRegistry({ count: 3 })).toEqual([]);
  });

  it('groups and sorts tools by group then title', () => {
    const grouped = groupTools([
      { title: 'Zeta', href: '/z/', description: '', group: 'Tax' },
      { title: 'Alpha', href: '/a/', description: '', group: 'Tax' },
      { title: 'EMI', href: '/e/', description: '', group: 'Money' },
    ]);
    expect(grouped.map(g => g.group)).toEqual(['Money', 'Tax']);
    expect(grouped[1]?.tools.map(t => t.title)).toEqual(['Alpha', 'Zeta']);
  });

  it('loads the registry when present and never throws when absent', () => {
    expect(Array.isArray(loadToolDirectory())).toBe(true);
  });
});

describe('donation tiers', () => {
  it('has tiers with recognition perks only', () => {
    expect(DONATION_TIERS.length).toBeGreaterThanOrEqual(3);
    for (const tier of DONATION_TIERS) expect(tier.perks.length).toBeGreaterThan(0);
    expect(DONATION_TIERS[0]?.suggestedRupees).toBeNull();
  });

  it('formats rupees with Indian grouping', () => {
    expect(formatRupees(100000)).toBe('Rs 1,00,000');
  });
});
