import { describe, expect, it } from 'vitest';
import { CALCULATORS, defaultRaw, getCalculator, parseCashFlows, parseValues } from './calculators';
import { FINANCE_TOOLS } from './catalog';
import { FINANCE_REGISTRY } from '../registry';

describe('finance calculator configs', () => {
  it('every catalog tool has a calculator and the other way round', () => {
    expect(CALCULATORS.map(c => c.slug).sort()).toEqual(FINANCE_TOOLS.map(t => t.slug).sort());
  });

  it.each(CALCULATORS.map(c => [c.slug, c] as const))('%s computes with its example values', (_slug, config) => {
    const { values, errors } = parseValues(config, defaultRaw(config));
    expect(errors).toEqual([]);
    const out = config.compute(values);
    expect(out.error).toBeUndefined();
    expect(out.summary.length).toBeGreaterThan(0);
  });

  it('reports out-of-range and non-numeric input', () => {
    const config = getCalculator('sip');
    expect(config).toBeDefined();
    if (!config) return;
    const { errors } = parseValues(config, { ...defaultRaw(config), years: '0', amount: 'abc' });
    expect(errors.map(e => e.name).sort()).toEqual(['amount', 'years']);
  });

  it('accepts Indian digit grouping', () => {
    const config = getCalculator('lumpsum');
    if (!config) throw new Error('missing lumpsum');
    const { values, errors } = parseValues(config, { ...defaultRaw(config), principal: '1,00,000' });
    expect(errors).toEqual([]);
    expect(values.num('principal')).toBe(100_000);
  });

  it('loan prepayment after the last EMI is an error', () => {
    const config = getCalculator('car-loan-emi');
    if (!config) throw new Error('missing car-loan-emi');
    const { values } = parseValues(config, { ...defaultRaw(config), years: '1', prepay: '1000', prepayMonth: '13' });
    expect(config.compute(values).error).toBeTruthy();
  });

  it('parses XIRR cash flow lines and flags bad ones', () => {
    expect(parseCashFlows('2024-01-01, -1,000\n\n2025-01-01, 1100').entries).toEqual([
      { date: '2024-01-01', amount: -1000 },
      { date: '2025-01-01', amount: 1100 },
    ]);
    expect(parseCashFlows('yesterday 5').error).toMatch(/Line 1/);
  });

  it('registry lists every finance tool with a trailing-slash link', () => {
    const finance = FINANCE_REGISTRY.filter(t => t.group === 'finance');
    expect(finance).toHaveLength(FINANCE_TOOLS.length);
    for (const t of finance) expect(t.href).toMatch(/^\/tools\/finance\/[a-z-]+\/$/);
  });
});
