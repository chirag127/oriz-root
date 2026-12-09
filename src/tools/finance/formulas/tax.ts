import Decimal from 'decimal.js';
import { INDIA_FINANCE_RULES, type SurchargeBracket, type TaxSlab } from '../rules';

export type TaxAgeGroup = 'below60' | 'senior60to79' | 'superSenior80Plus';

export interface IncomeTaxInput {
  readonly grossIncome: number;
  readonly isSalaried: boolean;
  readonly ageGroup: TaxAgeGroup;
  readonly oldRegimeDeductions: number; // 80C + 80D + 80CCD(1B) + HRA + 24(b) etc.
}

export interface RegimeTaxBreakdown {
  readonly grossIncome: number;
  readonly standardDeduction: number;
  readonly otherDeductions: number;
  readonly taxableIncome: number;
  readonly slabTax: number;
  readonly rebate: number;
  readonly marginalReliefOnRebate: number;
  readonly taxAfterRebate: number;
  readonly surcharge: number;
  readonly cess: number;
  readonly totalTax: number;
  readonly effectiveRatePercent: number;
}

export interface IncomeTaxComparisonResult {
  readonly newRegime: RegimeTaxBreakdown;
  readonly oldRegime: RegimeTaxBreakdown;
  readonly recommended: 'new' | 'old' | 'tie';
  readonly savings: number;
}

function roundToNearestTen(amount: Decimal): Decimal {
  return amount.div(10).round().times(10);
}

function computeSlabTax(taxable: Decimal, slabs: readonly TaxSlab[]): Decimal {
  let prev = new Decimal(0);
  let tax = new Decimal(0);
  for (const slab of slabs) {
    if (taxable.lte(prev)) break;
    const upper = slab.upto === null ? taxable : Decimal.min(taxable, new Decimal(slab.upto));
    const slice = upper.minus(prev);
    if (slice.gt(0)) {
      tax = tax.plus(slice.times(slab.rate).div(100));
    }
    prev = upper;
  }
  return tax;
}

function computeSurchargeWithMarginalRelief(
  taxable: Decimal,
  baseTax: Decimal,
  slabs: readonly TaxSlab[],
  brackets: readonly SurchargeBracket[],
): Decimal {
  if (baseTax.lte(0)) return new Decimal(0);

  let applicable: SurchargeBracket | null = null;
  for (const b of brackets) {
    if (taxable.gt(b.above)) {
      applicable = b;
    }
  }
  if (!applicable) return new Decimal(0);

  const rawSurcharge = baseTax.times(applicable.rate).div(100);
  const rawTotal = baseTax.plus(rawSurcharge);

  // Marginal relief: tax + surcharge shall not exceed (tax at threshold + income above threshold)
  const threshold = new Decimal(applicable.above);
  const taxAtThreshold = computeSlabTax(threshold, slabs);
  let prevRate = 0;
  for (const b of brackets) {
    if (b.above < applicable.above) prevRate = b.rate;
  }
  const totalAtThreshold = taxAtThreshold.plus(taxAtThreshold.times(prevRate).div(100));
  const maxAllowed = totalAtThreshold.plus(taxable.minus(threshold));

  if (rawTotal.gt(maxAllowed)) {
    return Decimal.max(0, maxAllowed.minus(baseTax));
  }
  return rawSurcharge;
}

function computeRegime(params: {
  gross: Decimal;
  standardDeduction: Decimal;
  otherDeductions: Decimal;
  slabs: readonly TaxSlab[];
  surchargeBrackets: readonly SurchargeBracket[];
  rebateLimit: number;
  maxRebate: number;
  applyRebateMarginalRelief: boolean;
}): RegimeTaxBreakdown {
  const rawTaxable = Decimal.max(0, params.gross.minus(params.standardDeduction).minus(params.otherDeductions));
  const taxable = roundToNearestTen(rawTaxable);
  const slabTax = computeSlabTax(taxable, params.slabs);

  let rebate = new Decimal(0);
  let marginalReliefOnRebate = new Decimal(0);
  let taxAfterRebate = slabTax;

  if (taxable.lte(params.rebateLimit)) {
    rebate = Decimal.min(slabTax, new Decimal(params.maxRebate));
    taxAfterRebate = slabTax.minus(rebate);
  } else if (params.applyRebateMarginalRelief) {
    // s.156 (formerly 87A) marginal relief above Rs 12 lakh in new regime:
    // tax payable cannot exceed (taxable income - Rs 12,00,000).
    const excessIncome = taxable.minus(params.rebateLimit);
    if (slabTax.gt(excessIncome)) {
      marginalReliefOnRebate = slabTax.minus(excessIncome);
      taxAfterRebate = excessIncome;
    }
  }

  const surcharge = computeSurchargeWithMarginalRelief(taxable, taxAfterRebate, params.slabs, params.surchargeBrackets);

  const cess = taxAfterRebate.plus(surcharge).times(INDIA_FINANCE_RULES.incomeTax.cessRate).div(100);
  const totalTax = taxAfterRebate.plus(surcharge).plus(cess);
  const effectiveRate = params.gross.gt(0) ? totalTax.div(params.gross).times(100) : new Decimal(0);

  return {
    grossIncome: params.gross.toDecimalPlaces(2).toNumber(),
    standardDeduction: params.standardDeduction.toDecimalPlaces(2).toNumber(),
    otherDeductions: params.otherDeductions.toDecimalPlaces(2).toNumber(),
    taxableIncome: taxable.toDecimalPlaces(2).toNumber(),
    slabTax: slabTax.toDecimalPlaces(2).toNumber(),
    rebate: rebate.toDecimalPlaces(2).toNumber(),
    marginalReliefOnRebate: marginalReliefOnRebate.toDecimalPlaces(2).toNumber(),
    taxAfterRebate: taxAfterRebate.toDecimalPlaces(2).toNumber(),
    surcharge: surcharge.toDecimalPlaces(2).toNumber(),
    cess: cess.toDecimalPlaces(2).toNumber(),
    totalTax: totalTax.toDecimalPlaces(0).toNumber(),
    effectiveRatePercent: effectiveRate.toDecimalPlaces(2).toNumber(),
  };
}

/**
 * India Income Tax Calculator for TY 2026-27 (FY 2026-27) under Income-tax Act, 2025 (s.202).
 * Compares Default (New) Regime and Opt-out (Old) Regime side by side.
 */
export function calculateIncomeTax(input: IncomeTaxInput): IncomeTaxComparisonResult {
  const gross = new Decimal(Math.max(0, input.grossIncome));
  const rules = INDIA_FINANCE_RULES.incomeTax;

  const newStd = input.isSalaried
    ? Decimal.min(gross, new Decimal(rules.newRegime.standardDeductionSalaried))
    : new Decimal(0);
  const oldStd = input.isSalaried
    ? Decimal.min(gross, new Decimal(rules.oldRegime.standardDeductionSalaried))
    : new Decimal(0);

  const newRegime = computeRegime({
    gross,
    standardDeduction: newStd,
    otherDeductions: new Decimal(0),
    slabs: rules.newRegime.slabs,
    surchargeBrackets: rules.newRegime.surcharge,
    rebateLimit: rules.newRegime.rebateIncomeLimit,
    maxRebate: rules.newRegime.maxRebate,
    applyRebateMarginalRelief: true,
  });

  const oldRegime = computeRegime({
    gross,
    standardDeduction: oldStd,
    otherDeductions: new Decimal(Math.max(0, input.oldRegimeDeductions)),
    slabs: rules.oldRegime.slabsByAge[input.ageGroup],
    surchargeBrackets: rules.oldRegime.surcharge,
    rebateLimit: rules.oldRegime.rebateIncomeLimit,
    maxRebate: rules.oldRegime.maxRebate,
    applyRebateMarginalRelief: false,
  });

  const diff = oldRegime.totalTax - newRegime.totalTax;
  const recommended = diff > 0 ? 'new' : diff < 0 ? 'old' : 'tie';

  return {
    newRegime,
    oldRegime,
    recommended,
    savings: Math.abs(diff),
  };
}

export interface HraInput {
  readonly basicPlusDaAnnual: number;
  readonly hraReceivedAnnual: number;
  readonly rentPaidAnnual: number;
  readonly isMetro: boolean;
}

export interface HraResult {
  readonly actualHra: number;
  readonly rentMinusTenPercent: number;
  readonly metroCap: number;
  readonly exemptHra: number;
  readonly taxableHra: number;
}

/**
 * HRA Exemption (Old Regime only).
 * Exempt HRA = min(actual HRA, rent paid - 10% of salary, 50% metro / 40% non-metro of salary).
 * Under Income-tax Rules 2026, 8 cities qualify as metros (50%).
 */
export function calculateHra(input: HraInput): HraResult {
  const salary = new Decimal(Math.max(0, input.basicPlusDaAnnual));
  const hra = new Decimal(Math.max(0, input.hraReceivedAnnual));
  const rent = new Decimal(Math.max(0, input.rentPaidAnnual));

  const rentMinusTen = Decimal.max(0, rent.minus(salary.times(INDIA_FINANCE_RULES.hra.rentDeductionRate)));
  const capRate = input.isMetro ? INDIA_FINANCE_RULES.hra.metroRate : INDIA_FINANCE_RULES.hra.nonMetroRate;
  const metroCap = salary.times(capRate);

  const exempt = Decimal.min(hra, rentMinusTen, metroCap);
  const taxable = Decimal.max(0, hra.minus(exempt));

  return {
    actualHra: hra.toDecimalPlaces(2).toNumber(),
    rentMinusTenPercent: rentMinusTen.toDecimalPlaces(2).toNumber(),
    metroCap: metroCap.toDecimalPlaces(2).toNumber(),
    exemptHra: exempt.toDecimalPlaces(2).toNumber(),
    taxableHra: taxable.toDecimalPlaces(2).toNumber(),
  };
}

export interface GratuityInput {
  readonly lastMonthlyBasicDa: number;
  readonly yearsOfService: number;
  readonly extraMonths?: number; // 0 to 11
  readonly coveredByAct: boolean;
  readonly isGovernmentEmployee?: boolean;
}

export interface GratuityResult {
  readonly countedYears: number;
  readonly gratuityAmount: number;
  readonly taxExemptAmount: number;
  readonly taxableAmount: number;
}

/**
 * Gratuity calculator under Payment of Gratuity Act, 1972.
 * Covered: (Basic + DA) * 15/26 * rounded years (>6 months rounds up).
 * Not covered: (Average 10-month Basic + DA) * 15/30 * completed years.
 * Tax-exempt up to Rs 20 lakh for private employees; fully exempt for government employees.
 */
export function calculateGratuity(input: GratuityInput): GratuityResult {
  const wage = new Decimal(Math.max(0, input.lastMonthlyBasicDa));
  const fullYears = Math.max(0, Math.floor(input.yearsOfService));
  const extraMonths = Math.max(0, Math.min(11, Math.floor(input.extraMonths ?? 0)));

  const countedYears = input.coveredByAct && extraMonths > 6 ? fullYears + 1 : fullYears;
  const factor = input.coveredByAct ? new Decimal(15).div(26) : new Decimal(15).div(30);
  const gratuity = wage.times(factor).times(countedYears);

  const exemptCap = input.isGovernmentEmployee
    ? gratuity
    : new Decimal(INDIA_FINANCE_RULES.gratuity.privateTaxExemptLimit);

  const taxExempt = Decimal.min(gratuity, exemptCap);
  const taxable = Decimal.max(0, gratuity.minus(taxExempt));

  return {
    countedYears,
    gratuityAmount: gratuity.toDecimalPlaces(2).toNumber(),
    taxExemptAmount: taxExempt.toDecimalPlaces(2).toNumber(),
    taxableAmount: taxable.toDecimalPlaces(2).toNumber(),
  };
}

export type GstMode = 'add' | 'remove';

export interface GstInput {
  readonly amount: number;
  readonly gstRatePercent: number;
  readonly mode: GstMode;
}

export interface GstResult {
  readonly baseAmount: number;
  readonly gstAmount: number;
  readonly cgst: number;
  readonly sgst: number;
  readonly igst: number;
  readonly totalAmount: number;
}

/**
 * GST calculator (56th GST Council slabs: 0%, 0.25%, 1.5%, 3%, 5%, 18%, 40%).
 * Add GST: total = base * (1 + r). Remove GST: base = total / (1 + r).
 */
export function calculateGst(input: GstInput): GstResult {
  const amt = new Decimal(Math.max(0, input.amount));
  const r = new Decimal(Math.max(0, input.gstRatePercent)).div(100);

  const base = input.mode === 'add' ? amt : amt.div(new Decimal(1).plus(r));
  const total = input.mode === 'add' ? amt.times(new Decimal(1).plus(r)) : amt;
  const gst = total.minus(base);
  const half = gst.div(2);

  return {
    baseAmount: base.toDecimalPlaces(2).toNumber(),
    gstAmount: gst.toDecimalPlaces(2).toNumber(),
    cgst: half.toDecimalPlaces(2).toNumber(),
    sgst: half.toDecimalPlaces(2).toNumber(),
    igst: gst.toDecimalPlaces(2).toNumber(),
    totalAmount: total.toDecimalPlaces(2).toNumber(),
  };
}
