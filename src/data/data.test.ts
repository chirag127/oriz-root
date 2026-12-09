import { describe, expect, it } from 'vitest';
import { csvCell, parseCsv, toCsv } from './csv.ts';
import { DATASETS, getDataset } from './registry.ts';
import { datasetErrors, datasetJsonLd, datasetToCsv, formatCell, type Dataset } from './schema.ts';

const minimal = (): Record<string, unknown> => ({
  slug: 'sample',
  title: 'Sample',
  description: 'A sample dataset used only by the tests, long enough to pass the length rule.',
  category: 'Developer',
  period: null,
  source: { name: 'Example', url: 'https://example.org/', licence: null, licenceUrl: null },
  extraSources: [],
  method: 'manual',
  checked: '2026-12-09',
  notes: [],
  columns: [
    { key: 'a', label: 'A', type: 'number' },
    { key: 'b', label: 'B', type: 'string' },
  ],
  rows: [{ a: 1, b: null }],
});

describe('csv', () => {
  it('parses quotes, escaped quotes, commas and newlines', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\n"line\nbreak",z\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['line\nbreak', 'z'],
    ]);
  });

  it('quotes cells that need it and guards formula text', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(true)).toBe('true');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(toCsv(['k'], [['v "q"']])).toBe('k\r\n"v ""q"""\r\n');
  });

  it('round-trips through parseCsv', () => {
    const rows = [
      ['a', 'b, c'],
      ['"d"', 'e\nf'],
    ];
    expect(parseCsv(toCsv(rows[0] ?? [], rows.slice(1)))).toEqual(rows);
  });
});

describe('dataset schema', () => {
  it('accepts a valid dataset', () => {
    expect(datasetErrors(minimal(), 'sample')).toEqual([]);
  });

  it('rejects wrong types, unknown keys, missing keys and a slug mismatch', () => {
    const bad = { ...minimal(), rows: [{ a: 'one', c: 1 }] };
    const errors = datasetErrors(bad, 'other');
    expect(errors.some(e => e.includes('must match folder'))).toBe(true);
    expect(errors.some(e => e.includes('rows[0].a must be number'))).toBe(true);
    expect(errors.some(e => e.includes('unknown key "c"'))).toBe(true);
    expect(errors.some(e => e.includes('missing "b"'))).toBe(true);
  });

  it('rejects a non-https source and a bad date', () => {
    const bad = {
      ...minimal(),
      checked: '9 Dec 2026',
      source: { name: 'X', url: 'http://x.org', licence: null, licenceUrl: null },
    };
    const errors = datasetErrors(bad);
    expect(errors).toContain('source.url must be https');
    expect(errors).toContain('checked must be an ISO date (YYYY-MM-DD)');
  });

  it('formats cells for display', () => {
    expect(formatCell({ key: 'x', label: 'X', type: 'number', format: 'inr' }, 400000)).toBe('₹4,00,000');
    expect(formatCell({ key: 'x', label: 'X', type: 'number', format: 'percent' }, 5)).toBe('5%');
    expect(formatCell({ key: 'x', label: 'X', type: 'number', nullLabel: 'No upper limit' }, null)).toBe(
      'No upper limit',
    );
    expect(formatCell({ key: 'x', label: 'X', type: 'boolean' }, false)).toBe('No');
    expect(formatCell({ key: 'x', label: 'X', type: 'string' }, null)).toBe('Not given');
  });
});

describe('registered datasets', () => {
  it('loads at least the starter datasets with unique slugs', () => {
    const slugs = DATASETS.map(d => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of ['income-tax-slabs', 'rbi-policy-rates', 'bank-codes', 'http-status-codes', 'media-types'])
      expect(slugs).toContain(slug);
  });

  it('every dataset is valid and makes CSV with one line per row plus a header', () => {
    for (const d of DATASETS) {
      expect(datasetErrors(d, d.slug)).toEqual([]);
      expect(parseCsv(datasetToCsv(d))).toHaveLength(d.rows.length + 1);
    }
  });

  it('builds Dataset JSON-LD with JSON and CSV downloads', () => {
    const ld = datasetJsonLd(getDataset('bank-codes'), new URL('https://oriz.in'));
    expect(ld['@type']).toBe('Dataset');
    expect(ld.license).toBe('https://github.com/razorpay/ifsc/blob/master/LICENSE');
    expect(JSON.stringify(ld.distribution)).toContain('https://oriz.in/data/bank-codes/data.csv');
  });

  it('income tax slabs are contiguous per regime and age group and end open', () => {
    const tax: Dataset = getDataset('income-tax-slabs');
    const groups = new Map<string, Dataset['rows'][number][]>();
    for (const row of tax.rows) {
      const key = `${String(row.regime)}|${String(row.age_group)}`;
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    expect(groups.size).toBe(4);
    for (const rows of groups.values()) {
      expect(rows[0]?.income_from).toBe(0);
      rows.forEach((row, i) => {
        const next = rows[i + 1];
        if (next) expect(next.income_from).toBe(Number(row.income_to) + 1);
        else expect(row.income_to).toBeNull();
      });
    }
    const newTop = tax.rows.find(r => String(r.regime).startsWith('New') && r.income_to === null);
    expect(newTop).toMatchObject({ income_from: 2400001, rate_percent: 30 });
  });

  it('HTTP status codes include 200, 404 and 418 and use numbers', () => {
    const codes = getDataset('http-status-codes').rows.map(r => r.code);
    expect(codes).toEqual(expect.arrayContaining([200, 404, 418]));
    expect(codes.every(c => typeof c === 'number')).toBe(true);
  });
});
