import Decimal from 'decimal.js';

export interface YearlyGrowthRow {
  readonly year: number;
  readonly invested: number;
  readonly value: number;
  readonly gain: number;
}

export interface SipInput {
  readonly monthlyAmount: number;
  readonly annualReturnRate: number; // %
  readonly years: number;
  readonly inflationRate?: number; // % optional
}

export interface SipResult {
  readonly totalInvested: number;
  readonly futureValue: number;
  readonly estimatedReturns: number;
  readonly realFutureValue: number;
  readonly schedule: readonly YearlyGrowthRow[];
}

/**
 * Standard mutual fund SIP future value (annuity due — instalment at start of each month).
 * FV = P * [((1 + i)^n - 1) / i] * (1 + i), where i = r / 12 / 100.
 */
export function calculateSip(input: SipInput): SipResult {
  const P = new Decimal(Math.max(0, input.monthlyAmount));
  const years = Math.max(0, Math.floor(input.years));
  const months = years * 12;
  const rAnnual = new Decimal(input.annualReturnRate);
  const i = rAnnual.div(12).div(100);
  const infl = new Decimal(input.inflationRate ?? 0).div(100);

  if (months === 0 || P.lte(0)) {
    return {
      totalInvested: 0,
      futureValue: 0,
      estimatedReturns: 0,
      realFutureValue: 0,
      schedule: [],
    };
  }

  const schedule: YearlyGrowthRow[] = [];
  let balance = new Decimal(0);
  let invested = new Decimal(0);

  for (let m = 1; m <= months; m++) {
    invested = invested.plus(P);
    balance = balance.plus(P).times(new Decimal(1).plus(i));
    if (m % 12 === 0) {
      const yr = m / 12;
      schedule.push({
        year: yr,
        invested: invested.toDecimalPlaces(2).toNumber(),
        value: balance.toDecimalPlaces(2).toNumber(),
        gain: balance.minus(invested).toDecimalPlaces(2).toNumber(),
      });
    }
  }

  const realFv = infl.gt(0) ? balance.div(new Decimal(1).plus(infl).pow(years)) : balance;

  return {
    totalInvested: invested.toDecimalPlaces(2).toNumber(),
    futureValue: balance.toDecimalPlaces(2).toNumber(),
    estimatedReturns: balance.minus(invested).toDecimalPlaces(2).toNumber(),
    realFutureValue: realFv.toDecimalPlaces(2).toNumber(),
    schedule,
  };
}

export interface StepUpSipInput {
  readonly initialMonthlyAmount: number;
  readonly annualStepUpRate: number; // % increase each year
  readonly annualReturnRate: number; // %
  readonly years: number;
  readonly inflationRate?: number;
}

export interface StepUpSipRow extends YearlyGrowthRow {
  readonly monthlySip: number;
}

export interface StepUpSipResult {
  readonly totalInvested: number;
  readonly futureValue: number;
  readonly estimatedReturns: number;
  readonly finalMonthlySip: number;
  readonly realFutureValue: number;
  readonly schedule: readonly StepUpSipRow[];
}

/**
 * Step-up SIP: monthly SIP increases by annualStepUpRate% at the start of each new year.
 */
export function calculateStepUpSip(input: StepUpSipInput): StepUpSipResult {
  const base = new Decimal(Math.max(0, input.initialMonthlyAmount));
  const stepFactor = new Decimal(1).plus(new Decimal(input.annualStepUpRate).div(100));
  const years = Math.max(0, Math.floor(input.years));
  const i = new Decimal(input.annualReturnRate).div(12).div(100);
  const infl = new Decimal(input.inflationRate ?? 0).div(100);

  if (years === 0 || base.lte(0)) {
    return {
      totalInvested: 0,
      futureValue: 0,
      estimatedReturns: 0,
      finalMonthlySip: 0,
      realFutureValue: 0,
      schedule: [],
    };
  }

  let balance = new Decimal(0);
  let invested = new Decimal(0);
  let currentSip = base;
  const schedule: StepUpSipRow[] = [];

  for (let yr = 1; yr <= years; yr++) {
    if (yr > 1) {
      currentSip = currentSip.times(stepFactor);
    }
    for (let m = 1; m <= 12; m++) {
      invested = invested.plus(currentSip);
      balance = balance.plus(currentSip).times(new Decimal(1).plus(i));
    }
    schedule.push({
      year: yr,
      monthlySip: currentSip.toDecimalPlaces(2).toNumber(),
      invested: invested.toDecimalPlaces(2).toNumber(),
      value: balance.toDecimalPlaces(2).toNumber(),
      gain: balance.minus(invested).toDecimalPlaces(2).toNumber(),
    });
  }

  const realFv = infl.gt(0) ? balance.div(new Decimal(1).plus(infl).pow(years)) : balance;

  return {
    totalInvested: invested.toDecimalPlaces(2).toNumber(),
    futureValue: balance.toDecimalPlaces(2).toNumber(),
    estimatedReturns: balance.minus(invested).toDecimalPlaces(2).toNumber(),
    finalMonthlySip: currentSip.toDecimalPlaces(2).toNumber(),
    realFutureValue: realFv.toDecimalPlaces(2).toNumber(),
    schedule,
  };
}

export interface LumpsumInput {
  readonly principal: number;
  readonly annualReturnRate: number;
  readonly years: number;
  readonly inflationRate?: number;
}

export interface LumpsumResult {
  readonly principal: number;
  readonly futureValue: number;
  readonly estimatedReturns: number;
  readonly realFutureValue: number;
  readonly schedule: readonly YearlyGrowthRow[];
}

/**
 * Lumpsum compound growth: FV = P * (1 + r)^t.
 */
export function calculateLumpsum(input: LumpsumInput): LumpsumResult {
  const P = new Decimal(Math.max(0, input.principal));
  const years = Math.max(0, Math.floor(input.years));
  const r = new Decimal(input.annualReturnRate).div(100);
  const infl = new Decimal(input.inflationRate ?? 0).div(100);

  if (years === 0 || P.lte(0)) {
    return {
      principal: P.toNumber(),
      futureValue: P.toNumber(),
      estimatedReturns: 0,
      realFutureValue: P.toNumber(),
      schedule: [],
    };
  }

  const schedule: YearlyGrowthRow[] = [];
  for (let yr = 1; yr <= years; yr++) {
    const val = P.times(new Decimal(1).plus(r).pow(yr));
    schedule.push({
      year: yr,
      invested: P.toDecimalPlaces(2).toNumber(),
      value: val.toDecimalPlaces(2).toNumber(),
      gain: val.minus(P).toDecimalPlaces(2).toNumber(),
    });
  }

  const fv = P.times(new Decimal(1).plus(r).pow(years));
  const realFv = infl.gt(0) ? fv.div(new Decimal(1).plus(infl).pow(years)) : fv;

  return {
    principal: P.toDecimalPlaces(2).toNumber(),
    futureValue: fv.toDecimalPlaces(2).toNumber(),
    estimatedReturns: fv.minus(P).toDecimalPlaces(2).toNumber(),
    realFutureValue: realFv.toDecimalPlaces(2).toNumber(),
    schedule,
  };
}

export interface SwpInput {
  readonly initialCorpus: number;
  readonly monthlyWithdrawal: number;
  readonly annualReturnRate: number;
  readonly years: number;
}

export interface SwpYearRow {
  readonly year: number;
  readonly withdrawnThisYear: number;
  readonly totalWithdrawn: number;
  readonly endingBalance: number;
}

export interface SwpResult {
  readonly initialCorpus: number;
  readonly totalWithdrawn: number;
  readonly finalBalance: number;
  readonly monthsLasted: number;
  readonly depleted: boolean;
  readonly schedule: readonly SwpYearRow[];
}

/**
 * Systematic Withdrawal Plan (SWP): each month balance earns monthly return, then withdrawal is deducted.
 */
export function calculateSwp(input: SwpInput): SwpResult {
  const initial = new Decimal(Math.max(0, input.initialCorpus));
  const W = new Decimal(Math.max(0, input.monthlyWithdrawal));
  const years = Math.max(0, Math.floor(input.years));
  const months = years * 12;
  const i = new Decimal(input.annualReturnRate).div(12).div(100);

  let balance = initial;
  let totalWithdrawn = new Decimal(0);
  let monthsLasted = 0;
  let depleted = false;
  const schedule: SwpYearRow[] = [];

  for (let yr = 1; yr <= years; yr++) {
    let yearWithdrawn = new Decimal(0);
    for (let m = 1; m <= 12; m++) {
      if (balance.lte(0)) {
        depleted = true;
        break;
      }
      balance = balance.times(new Decimal(1).plus(i));
      const actualWithdrawal = Decimal.min(balance, W);
      balance = balance.minus(actualWithdrawal);
      yearWithdrawn = yearWithdrawn.plus(actualWithdrawal);
      totalWithdrawn = totalWithdrawn.plus(actualWithdrawal);
      monthsLasted++;
      if (balance.lte(0) && (yr - 1) * 12 + m < months) {
        depleted = true;
      }
    }
    schedule.push({
      year: yr,
      withdrawnThisYear: yearWithdrawn.toDecimalPlaces(2).toNumber(),
      totalWithdrawn: totalWithdrawn.toDecimalPlaces(2).toNumber(),
      endingBalance: Decimal.max(0, balance).toDecimalPlaces(2).toNumber(),
    });
    if (depleted) break;
  }

  return {
    initialCorpus: initial.toDecimalPlaces(2).toNumber(),
    totalWithdrawn: totalWithdrawn.toDecimalPlaces(2).toNumber(),
    finalBalance: Decimal.max(0, balance).toDecimalPlaces(2).toNumber(),
    monthsLasted,
    depleted,
    schedule,
  };
}

export interface CagrInput {
  readonly initialValue: number;
  readonly finalValue: number;
  readonly years: number;
}

export interface CagrResult {
  readonly cagrPercent: number | null;
  readonly absoluteReturnPercent: number | null;
  readonly totalGain: number;
}

/**
 * Compound Annual Growth Rate: CAGR = (FV / PV)^(1/t) - 1.
 */
export function calculateCagr(input: CagrInput): CagrResult {
  const pv = new Decimal(input.initialValue);
  const fv = new Decimal(input.finalValue);
  const t = new Decimal(input.years);
  const totalGain = fv.minus(pv).toDecimalPlaces(2).toNumber();

  if (pv.lte(0) || fv.lt(0) || t.lte(0)) {
    return { cagrPercent: null, absoluteReturnPercent: null, totalGain };
  }

  const absPct = fv.minus(pv).div(pv).times(100).toDecimalPlaces(2).toNumber();
  if (fv.eq(0)) {
    return { cagrPercent: -100, absoluteReturnPercent: absPct, totalGain };
  }

  const ratio = fv.div(pv);
  const cagr = ratio.pow(new Decimal(1).div(t)).minus(1).times(100);

  return {
    cagrPercent: cagr.toDecimalPlaces(2).toNumber(),
    absoluteReturnPercent: absPct,
    totalGain,
  };
}

export interface CashFlowEntry {
  readonly date: string; // YYYY-MM-DD
  readonly amount: number; // negative for outflow (investment), positive for inflow (redemption)
}

export interface XirrResult {
  readonly xirrPercent: number | null;
  readonly totalOutflow: number;
  readonly totalInflow: number;
  readonly netProfit: number;
  readonly error?: string;
}

/**
 * Extended Internal Rate of Return (Excel XIRR convention, 365-day year).
 * Solves sum(CF_k / (1 + x)^((d_k - d_0)/365)) = 0 using Newton-Raphson with bisection fallback.
 */
export function calculateXirr(entries: readonly CashFlowEntry[]): XirrResult {
  const parsed = entries
    .map(e => {
      const ms = Date.parse(`${e.date}T00:00:00Z`);
      return { ms, amount: e.amount };
    })
    .filter(e => Number.isFinite(e.ms) && Number.isFinite(e.amount) && e.amount !== 0)
    .sort((a, b) => a.ms - b.ms);

  let totalOutflow = 0;
  let totalInflow = 0;
  for (const p of parsed) {
    if (p.amount < 0) totalOutflow += -p.amount;
    else totalInflow += p.amount;
  }
  const netProfit = Number((totalInflow - totalOutflow).toFixed(2));

  if (parsed.length < 2) {
    return {
      xirrPercent: null,
      totalOutflow: Number(totalOutflow.toFixed(2)),
      totalInflow: Number(totalInflow.toFixed(2)),
      netProfit,
      error: 'Add at least two dated cash flows.',
    };
  }

  const hasNeg = parsed.some(p => p.amount < 0);
  const hasPos = parsed.some(p => p.amount > 0);
  if (!hasNeg || !hasPos) {
    return {
      xirrPercent: null,
      totalOutflow: Number(totalOutflow.toFixed(2)),
      totalInflow: Number(totalInflow.toFixed(2)),
      netProfit,
      error: 'Cash flows must include at least one negative (investment) and one positive (withdrawal/value) entry.',
    };
  }

  const d0 = parsed[0].ms;
  const MS_PER_DAY = 86_400_000;
  const flows = parsed.map(p => ({
    t: (p.ms - d0) / MS_PER_DAY / 365,
    cf: p.amount,
  }));

  if (flows.every(f => f.t === 0)) {
    return {
      xirrPercent: null,
      totalOutflow: Number(totalOutflow.toFixed(2)),
      totalInflow: Number(totalInflow.toFixed(2)),
      netProfit,
      error: 'Cash flows must span at least two different dates.',
    };
  }

  const npv = (rate: number): number => {
    const base = 1 + rate;
    if (base <= 0) return Number.NaN;
    let sum = 0;
    for (const f of flows) {
      sum += f.cf / Math.pow(base, f.t);
    }
    return sum;
  };

  const dNpv = (rate: number): number => {
    const base = 1 + rate;
    if (base <= 0) return Number.NaN;
    let sum = 0;
    for (const f of flows) {
      if (f.t === 0) continue;
      sum += (-f.t * f.cf) / Math.pow(base, f.t + 1);
    }
    return sum;
  };

  // Newton-Raphson from initial guess 0.1
  let rate = 0.1;
  for (let iter = 0; iter < 100; iter++) {
    const val = npv(rate);
    if (!Number.isFinite(val)) break;
    if (Math.abs(val) < 1e-7) {
      return {
        xirrPercent: Number((rate * 100).toFixed(2)),
        totalOutflow: Number(totalOutflow.toFixed(2)),
        totalInflow: Number(totalInflow.toFixed(2)),
        netProfit,
      };
    }
    const deriv = dNpv(rate);
    if (!Number.isFinite(deriv) || Math.abs(deriv) < 1e-12) break;
    const next = rate - val / deriv;
    if (!Number.isFinite(next) || next <= -0.999999 || next > 100) break;
    if (Math.abs(next - rate) < 1e-9) {
      rate = next;
      if (Math.abs(npv(rate)) < 1e-5) {
        return {
          xirrPercent: Number((rate * 100).toFixed(2)),
          totalOutflow: Number(totalOutflow.toFixed(2)),
          totalInflow: Number(totalInflow.toFixed(2)),
          netProfit,
        };
      }
      break;
    }
    rate = next;
  }

  // Bisection fallback on [-0.9999, 10]
  let low = -0.9999;
  let high = 10;
  let fLow = npv(low);
  let fHigh = npv(high);

  if (Number.isFinite(fLow) && Number.isFinite(fHigh) && fLow * fHigh <= 0) {
    for (let iter = 0; iter < 200; iter++) {
      const mid = (low + high) / 2;
      const fMid = npv(mid);
      if (Math.abs(fMid) < 1e-7 || (high - low) / 2 < 1e-9) {
        return {
          xirrPercent: Number((mid * 100).toFixed(2)),
          totalOutflow: Number(totalOutflow.toFixed(2)),
          totalInflow: Number(totalInflow.toFixed(2)),
          netProfit,
        };
      }
      if (fLow * fMid <= 0) {
        high = mid;
        fHigh = fMid;
      } else {
        low = mid;
        fLow = fMid;
      }
    }
  }

  return {
    xirrPercent: null,
    totalOutflow: Number(totalOutflow.toFixed(2)),
    totalInflow: Number(totalInflow.toFixed(2)),
    netProfit,
    error: 'Could not converge on a single XIRR for these cash flows.',
  };
}

export interface InflationGoalInput {
  readonly currentGoalCost: number;
  readonly years: number;
  readonly inflationRate: number; // %
  readonly expectedReturnRate: number; // %
  readonly existingSavings?: number;
}

export interface InflationGoalResult {
  readonly futureGoalCost: number;
  readonly existingSavingsFutureValue: number;
  readonly shortfall: number;
  readonly requiredMonthlySip: number;
  readonly requiredLumpsumToday: number;
}

/**
 * Inflation-adjusted goal planner: computes future cost, grows existing savings,
 * and derives required monthly SIP (annuity due) and lumpsum today for the shortfall.
 */
export function calculateInflationGoal(input: InflationGoalInput): InflationGoalResult {
  const costToday = new Decimal(Math.max(0, input.currentGoalCost));
  const years = Math.max(0, Math.floor(input.years));
  const infl = new Decimal(input.inflationRate).div(100);
  const ret = new Decimal(input.expectedReturnRate).div(100);
  const existing = new Decimal(Math.max(0, input.existingSavings ?? 0));

  const futureGoalCost = costToday.times(new Decimal(1).plus(infl).pow(years));
  const existingFv = existing.times(new Decimal(1).plus(ret).pow(years));
  const shortfall = Decimal.max(0, futureGoalCost.minus(existingFv));

  if (years === 0 || shortfall.lte(0)) {
    return {
      futureGoalCost: futureGoalCost.toDecimalPlaces(2).toNumber(),
      existingSavingsFutureValue: existingFv.toDecimalPlaces(2).toNumber(),
      shortfall: shortfall.toDecimalPlaces(2).toNumber(),
      requiredMonthlySip: 0,
      requiredLumpsumToday: shortfall.toDecimalPlaces(2).toNumber(),
    };
  }

  const months = years * 12;
  const i = ret.div(12);
  let requiredSip: Decimal;
  if (i.eq(0)) {
    requiredSip = shortfall.div(months);
  } else {
    const factor = new Decimal(1).plus(i).pow(months).minus(1).div(i).times(new Decimal(1).plus(i));
    requiredSip = shortfall.div(factor);
  }

  const requiredLumpsum = shortfall.div(new Decimal(1).plus(ret).pow(years));

  return {
    futureGoalCost: futureGoalCost.toDecimalPlaces(2).toNumber(),
    existingSavingsFutureValue: existingFv.toDecimalPlaces(2).toNumber(),
    shortfall: shortfall.toDecimalPlaces(2).toNumber(),
    requiredMonthlySip: requiredSip.toDecimalPlaces(2).toNumber(),
    requiredLumpsumToday: requiredLumpsum.toDecimalPlaces(2).toNumber(),
  };
}
