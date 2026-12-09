import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { diffRow, parseSelection } from './compare.ts';
import { ATTRIBUTE_KEYS, deriveCompare } from './derive-compare.ts';
import { DEFAULT_FILTERS, filterAndSort } from './finder.ts';
import { formatAttributeValue } from './format.ts';
import { clearCardCache, getComparableCards, loadAllCards, toCardIndexItem } from './loader.ts';
import { migrateAllCards } from './migrate/migrate.ts';
import type { CardRecord } from './types.ts';
import { validateCardRecord } from './validate.ts';

const base: Omit<CardRecord, 'compare'> = {
  schemaVersion: '1.1',
  id: 'test-bank-gold',
  meta: {
    status: 'active',
    lastVerified: '2026-12-01',
    confidence: 'high',
    sources: [{ url: 'https://example.com/card' }],
  },
  identity: {
    name: 'Gold',
    issuer: { id: 'test-bank', name: 'Test Bank', kind: 'private-bank' },
    type: 'credit',
    network: [{ scheme: 'Visa', variant: null }],
  },
  fees: [
    { kind: 'joining', amount: { inr: 500 }, gstExtra: true },
    {
      kind: 'annual',
      amount: { inr: 1000 },
      gstExtra: true,
      waiver: { condition: 'Spend 1 lakh', spendThresholdInr: 100000 },
    },
  ],
  rewards: { currency: 'cashback', baseRate: { category: 'all', effectivePct: 1 } },
  lounge: { domestic: { visits: 2, period: { per: 'calendar-quarter', count: 1 } } },
};

const tmpDirs: string[] = [];
afterAll(() => {
  for (const d of tmpDirs) rmSync(d, { recursive: true, force: true });
});

describe('deriveCompare', () => {
  const c = deriveCompare(base, new Date('2026-12-09T00:00:00Z'));

  it('has exactly the 319 attribute keys', () => {
    expect(ATTRIBUTE_KEYS.length).toBe(319);
    expect(Object.keys(c).sort()).toEqual([...ATTRIBUTE_KEYS].sort());
  });

  it('derives known values and leaves unknown ones null', () => {
    expect(c['identity.network']).toEqual(['Visa']);
    expect(c['fees.annual.inr']).toBe(1000);
    expect(c['fees.annual.waivable']).toBe(true);
    expect(c['fees.firstYearCostInr']).toBe(590);
    expect(c['lounge.domestic.visitsPerYear']).toBe(8);
    expect(c['meta.daysSinceVerified']).toBe(8);
    expect(c['interest.monthlyPct']).toBeNull();
    expect(c['eligibility.minCreditScore']).toBeNull();
    // 1.2 lakh a year spend meets the 1 lakh waiver, so no fee is charged.
    expect(c['value.light-10k.netPerYearInr']).toBe(1200);
  });

  it('passes the schema', () => {
    expect(validateCardRecord({ ...base, compare: c })).toEqual({ valid: true, errors: [] });
  });

  it('rejects a record missing compare keys', () => {
    const r = validateCardRecord({ ...base, compare: { 'identity.type': 'credit' } });
    expect(r.valid).toBe(false);
    expect(r.errors.join(' ')).toMatch(/missing 318/);
  });
});

describe('loader', () => {
  it('loads, validates and filters low confidence for compare', () => {
    const dir = mkdtempSync(join(tmpdir(), 'oriz-cards-'));
    tmpDirs.push(dir);
    const low = { ...base, id: 'test-bank-basic', meta: { ...base.meta, confidence: 'low' } };
    writeFileSync(join(dir, 'test-bank.json'), JSON.stringify([base, low]));
    clearCardCache();
    expect(loadAllCards(dir)).toHaveLength(2);
    expect(getComparableCards(false, dir).map(c => c.id)).toEqual(['test-bank-gold']);
    clearCardCache();
  });

  it('throws on an invalid card', () => {
    const dir = mkdtempSync(join(tmpdir(), 'oriz-cards-'));
    tmpDirs.push(dir);
    writeFileSync(join(dir, 'bad.json'), JSON.stringify([{ ...base, id: 'Bad Id' }]));
    clearCardCache();
    expect(() => loadAllCards(dir)).toThrow(/Card validation failed/);
    clearCardCache();
  });
});

describe('migration', () => {
  it('maps legacy fields, nulls the rest and keeps confidence low unless verifier-marked', () => {
    const src = mkdtempSync(join(tmpdir(), 'oriz-legacy-'));
    const out = mkdtempSync(join(tmpdir(), 'oriz-out-'));
    tmpDirs.push(src, out);
    const legacy = {
      id: 'demo-bank-one',
      issuer: 'Demo Bank',
      issuerType: 'private-bank',
      name: 'One',
      type: 'credit',
      networks: ['RuPay'],
      tier: 'entry',
      coBrandPartner: null,
      joiningFeeInr: 0,
      annualFeeInr: 0,
      feeWaiver: null,
      rewardType: 'cashback',
      baseRewardRate: 1,
      acceleratedRewards: [],
      welcomeBenefit: null,
      loungeDomestic: 4,
      loungeInternational: null,
      fuelSurchargeWaiver: false,
      forexMarkupPct: 3.5,
      upiOnRupayCredit: true,
      contactless: null,
      minIncomeInrPerYear: null,
      minAge: 21,
      status: 'active',
      officialUrl: 'https://demo.example/one',
      sourceUrls: ['https://demo.example/one'],
      verifiedOn: '2026-12-09',
      confidence: 'high',
      notes: 'Plain note',
    };
    const verified = { ...legacy, id: 'demo-bank-two', name: 'Two', notes: '[VERIFIED] Checked MITC.' };
    writeFileSync(join(src, 'demo-bank.json'), JSON.stringify([legacy, verified]));
    const stats = migrateAllCards(src, out);
    expect(stats).toMatchObject({ totalInput: 2, uniqueOutput: 2, lowConfidence: 1, highOrMediumConfidence: 1 });

    clearCardCache();
    const cards = loadAllCards(out);
    const one = cards.find(c => c.id === 'demo-bank-one');
    const two = cards.find(c => c.id === 'demo-bank-two');
    expect(one?.meta.confidence).toBe('low');
    expect(two?.meta.confidence).toBe('high');
    expect(one?.compare['rewards.all.effectivePct']).toBe(1);
    expect(one?.compare['lounge.domestic.visitsPerYear']).toBe(4);
    expect(one?.compare['fees.forex-markup.pct']).toBe(3.5);
    expect(one?.compare['identity.subtype.lifetime-free']).toBe(true);
    expect(one?.compare['interest.annualPct']).toBeNull();
    clearCardCache();
  });
});

describe('finder, compare and format', () => {
  const item = toCardIndexItem({ ...base, compare: deriveCompare(base) });
  const free = { ...item, id: 'free', name: 'Free', annualFeeInr: 0, annualWaivable: false };
  const unknown = {
    ...item,
    id: 'unk',
    name: 'Unknown',
    annualFeeInr: null,
    annualWaivable: false,
    confidence: 'low' as const,
  };

  it('never treats an unknown fee as free', () => {
    expect(filterAndSort([item, free, unknown], { ...DEFAULT_FILTERS, fee: 'free' }).map(i => i.id)).toEqual(['free']);
    expect(filterAndSort([item, free, unknown], { ...DEFAULT_FILTERS, sort: 'annual' }).map(i => i.id)).toEqual([
      'free',
      'test-bank-gold',
      'unk',
    ]);
    expect(filterAndSort([item, unknown], { ...DEFAULT_FILTERS, verifiedOnly: true })).toHaveLength(1);
  });

  it('marks differing rows and the best value', () => {
    expect(diffRow([100, 200, null], 'lower')).toEqual({ differs: true, best: [0] });
    expect(diffRow([true, true], 'higher')).toEqual({ differs: false, best: [] });
    expect(diffRow([1, null], 'higher')).toEqual({ differs: true, best: [] });
  });

  it('parses up to 4 safe ids', () => {
    expect(parseSelection('?cards=a,b,b,BAD,c,d,e')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('formats unknown as Not known', () => {
    expect(formatAttributeValue({ type: 'number', unit: 'INR' }, null)).toBe('Not known');
    expect(formatAttributeValue({ type: 'number', unit: 'INR' }, 1500)).toBe('₹1,500');
    expect(formatAttributeValue({ type: 'boolean', unit: null }, false)).toBe('No');
  });
});
