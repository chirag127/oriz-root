import Decimal from 'decimal.js';
import { INDIA_FINANCE_RULES } from '../rules';

export interface FdInput {
  readonly principal: number;
  readonly annualRate: number; // %
  readonly years: number;
  readonly compoundingPerYear?: 1 | 2 | 4 | 12; // Indian banks default to 4 (quarterly)
}

export interface FdResult {
  readonly principal: number;
  readonly maturityAmount: number;
  readonly totalInterest: number;
  readonly effectiveAnnualYield: number;
}

/**
 * Bank Fixed Deposit: A = P * (1 + r/m)^(m*t). Indian banks compound quarterly (m = 4).
 */
export function calculateFd(input: FdInput): FdResult {
  const P = new Decimal(Math.max(0, input.principal));
  const r = new Decimal(Math.max(0, input.annualRate)).div(100);
  const t = new Decimal(Math.max(0, input.years));
  const m = new Decimal(input.compoundingPerYear ?? 4);

  const maturity = P.times(new Decimal(1).plus(r.div(m)).pow(m.times(t)));
  const eay = new Decimal(1).plus(r.div(m)).pow(m).minus(1).times(100);

  return {
    principal: P.toDecimalPlaces(2).toNumber(),
    maturityAmount: maturity.toDecimalPlaces(2).toNumber(),
    totalInterest: maturity.minus(P).toDecimalPlaces(2).toNumber(),
    effectiveAnnualYield: eay.toDecimalPlaces(2).toNumber(),
  };
}

export interface RdInput {
  readonly monthlyDeposit: number;
  readonly annualRate: number; // %
  readonly months: number;
}

export interface RdResult {
  readonly totalDeposited: number;
  readonly maturityAmount: number;
  readonly totalInterest: number;
}

/**
 * Indian Bank Recurring Deposit (quarterly compounding on each monthly instalment):
 * M = sum_{k=1..n} P * (1 + r/4)^(4 * (n - k + 1) / 12)
 */
export function calculateRd(input: RdInput): RdResult {
  const P = new Decimal(Math.max(0, input.monthlyDeposit));
  const r = new Decimal(Math.max(0, input.annualRate)).div(100);
  const n = Math.max(0, Math.floor(input.months));

  if (n === 0 || P.lte(0)) {
    return { totalDeposited: 0, maturityAmount: 0, totalInterest: 0 };
  }

  const qBase = new Decimal(1).plus(r.div(4));
  let maturity = new Decimal(0);
  for (let k = 1; k <= n; k++) {
    const quarters = new Decimal(n - k + 1).div(3);
    maturity = maturity.plus(P.times(qBase.pow(quarters)));
  }

  const deposited = P.times(n);
  return {
    totalDeposited: deposited.toDecimalPlaces(2).toNumber(),
    maturityAmount: maturity.toDecimalPlaces(2).toNumber(),
    totalInterest: maturity.minus(deposited).toDecimalPlaces(2).toNumber(),
  };
}

export interface PpfInput {
  readonly annualDeposit: number; // Rs 500 to Rs 1,50,000
  readonly years: number; // 15 base, extendable in 5-year blocks
  readonly annualRate?: number; // default 7.1% (Q3 FY 2026-27)
}

export interface PpfYearRow {
  readonly year: number;
  readonly deposit: number;
  readonly interest: number;
  readonly closingBalance: number;
}

export interface PpfResult {
  readonly totalDeposited: number;
  readonly totalInterest: number;
  readonly maturityAmount: number;
  readonly schedule: readonly PpfYearRow[];
}

/**
 * Public Provident Fund (PPF): yearly compounding assuming deposit on/before 5 April each FY.
 * Current official rate: 7.1% p.a. (NSI / DoP SB Order 12/2026).
 */
export function calculatePpf(input: PpfInput): PpfResult {
  const deposit = new Decimal(Math.max(0, input.annualDeposit));
  const years = Math.max(1, Math.floor(input.years));
  const rate = new Decimal(input.annualRate ?? INDIA_FINANCE_RULES.smallSavings.ppf.rate).div(100);

  let balance = new Decimal(0);
  let totalDeposited = new Decimal(0);
  let totalInterest = new Decimal(0);
  const schedule: PpfYearRow[] = [];

  for (let yr = 1; yr <= years; yr++) {
    totalDeposited = totalDeposited.plus(deposit);
    const interest = balance.plus(deposit).times(rate);
    balance = balance.plus(deposit).plus(interest);
    totalInterest = totalInterest.plus(interest);
    schedule.push({
      year: yr,
      deposit: deposit.toDecimalPlaces(2).toNumber(),
      interest: interest.toDecimalPlaces(2).toNumber(),
      closingBalance: balance.toDecimalPlaces(2).toNumber(),
    });
  }

  return {
    totalDeposited: totalDeposited.toDecimalPlaces(2).toNumber(),
    totalInterest: totalInterest.toDecimalPlaces(2).toNumber(),
    maturityAmount: balance.toDecimalPlaces(2).toNumber(),
    schedule,
  };
}

export interface EpfInput {
  readonly monthlyBasicDa: number;
  readonly currentAge: number;
  readonly retirementAge: number;
  readonly employeePercent: number; // typically 12%
  readonly annualSalaryIncreasePercent: number;
  readonly currentBalance?: number;
  readonly annualRate?: number; // default 8.25% (EPFO FY 2025-26)
  readonly capEpsAt15k?: boolean; // default true (statutory Rs 1,250/month EPS diversion)
}

export interface EpfYearRow {
  readonly age: number;
  readonly employeeContribution: number;
  readonly employerEpfContribution: number;
  readonly interest: number;
  readonly closingBalance: number;
}

export interface EpfResult {
  readonly yearsToRetirement: number;
  readonly totalEmployeeContribution: number;
  readonly totalEmployerEpfContribution: number;
  readonly totalInterest: number;
  readonly maturityCorpus: number;
  readonly schedule: readonly EpfYearRow[];
}

/**
 * Employees' Provident Fund (EPF) projection.
 * Employer contributes 12% of Basic+DA: 8.33% (capped at Rs 1,250/month on Rs 15,000 wage ceiling
 * when capEpsAt15k is true) goes to EPS; the remainder goes to EPF.
 * Interest is computed monthly on running balance and credited at year-end (EPFO rule).
 */
export function calculateEpf(input: EpfInput): EpfResult {
  const years = Math.max(0, Math.floor(input.retirementAge - input.currentAge));
  const rate = new Decimal(input.annualRate ?? INDIA_FINANCE_RULES.epf.rate).div(100);
  const monthlyRate = rate.div(12);
  const empPct = new Decimal(Math.max(0, input.employeePercent)).div(100);
  const hikeFactor = new Decimal(1).plus(new Decimal(input.annualSalaryIncreasePercent).div(100));
  const capEps = input.capEpsAt15k ?? true;
  const epsCap = new Decimal(INDIA_FINANCE_RULES.epf.epsMonthlyCap);
  const epsRate = new Decimal(INDIA_FINANCE_RULES.epf.epsRate).div(100);

  let balance = new Decimal(Math.max(0, input.currentBalance ?? 0));
  let salary = new Decimal(Math.max(0, input.monthlyBasicDa));
  let totalEmp = new Decimal(0);
  let totalEmpr = new Decimal(0);
  let totalInt = new Decimal(0);
  const schedule: EpfYearRow[] = [];

  for (let yr = 1; yr <= years; yr++) {
    if (yr > 1) {
      salary = salary.times(hikeFactor);
    }
    let yrEmp = new Decimal(0);
    let yrEmpr = new Decimal(0);
    let yrInt = new Decimal(0);

    for (let m = 1; m <= 12; m++) {
      const empContrib = salary.times(empPct);
      const totalEmployerStatutory = salary.times(0.12);
      const epsDiversion = capEps ? Decimal.min(salary.times(epsRate), epsCap) : salary.times(epsRate);
      const emprEpfContrib = Decimal.max(0, totalEmployerStatutory.minus(epsDiversion));

      balance = balance.plus(empContrib).plus(emprEpfContrib);
      yrEmp = yrEmp.plus(empContrib);
      yrEmpr = yrEmpr.plus(emprEpfContrib);
      yrInt = yrInt.plus(balance.times(monthlyRate));
    }

    balance = balance.plus(yrInt);
    totalEmp = totalEmp.plus(yrEmp);
    totalEmpr = totalEmpr.plus(yrEmpr);
    totalInt = totalInt.plus(yrInt);

    schedule.push({
      age: input.currentAge + yr,
      employeeContribution: yrEmp.toDecimalPlaces(2).toNumber(),
      employerEpfContribution: yrEmpr.toDecimalPlaces(2).toNumber(),
      interest: yrInt.toDecimalPlaces(2).toNumber(),
      closingBalance: balance.toDecimalPlaces(2).toNumber(),
    });
  }

  return {
    yearsToRetirement: years,
    totalEmployeeContribution: totalEmp.toDecimalPlaces(2).toNumber(),
    totalEmployerEpfContribution: totalEmpr.toDecimalPlaces(2).toNumber(),
    totalInterest: totalInt.toDecimalPlaces(2).toNumber(),
    maturityCorpus: balance.toDecimalPlaces(2).toNumber(),
    schedule,
  };
}

export interface NpsInput {
  readonly monthlyContribution: number;
  readonly currentAge: number;
  readonly retirementAge: number; // typically 60
  readonly expectedReturnRate: number; // %
  readonly annuityPercent: number; // minimum 40% at age 60 under PFRDA rules
  readonly expectedAnnuityRate: number; // % p.a.
}

export interface NpsResult {
  readonly yearsInvested: number;
  readonly totalInvested: number;
  readonly totalCorpus: number;
  readonly totalGain: number;
  readonly lumpSumWithdrawal: number;
  readonly annuityCorpus: number;
  readonly estimatedMonthlyPension: number;
}

/**
 * National Pension System (NPS) Tier-I projection.
 * At normal exit (age 60), up to 60% may be withdrawn as lump sum (tax-exempt) and
 * at least 40% must be used to buy an annuity under PFRDA regulations.
 */
export function calculateNps(input: NpsInput): NpsResult {
  const years = Math.max(0, Math.floor(input.retirementAge - input.currentAge));
  const months = years * 12;
  const P = new Decimal(Math.max(0, input.monthlyContribution));
  const i = new Decimal(input.expectedReturnRate).div(12).div(100);
  const annuityPct = new Decimal(Math.min(100, Math.max(0, input.annuityPercent))).div(100);
  const annuityRate = new Decimal(Math.max(0, input.expectedAnnuityRate)).div(100);

  if (months === 0 || P.lte(0)) {
    return {
      yearsInvested: years,
      totalInvested: 0,
      totalCorpus: 0,
      totalGain: 0,
      lumpSumWithdrawal: 0,
      annuityCorpus: 0,
      estimatedMonthlyPension: 0,
    };
  }

  let corpus: Decimal;
  if (i.eq(0)) {
    corpus = P.times(months);
  } else {
    corpus = P.times(new Decimal(1).plus(i).pow(months).minus(1).div(i)).times(new Decimal(1).plus(i));
  }

  const invested = P.times(months);
  const annuityCorpus = corpus.times(annuityPct);
  const lumpSum = corpus.minus(annuityCorpus);
  const monthlyPension = annuityCorpus.times(annuityRate).div(12);

  return {
    yearsInvested: years,
    totalInvested: invested.toDecimalPlaces(2).toNumber(),
    totalCorpus: corpus.toDecimalPlaces(2).toNumber(),
    totalGain: corpus.minus(invested).toDecimalPlaces(2).toNumber(),
    lumpSumWithdrawal: lumpSum.toDecimalPlaces(2).toNumber(),
    annuityCorpus: annuityCorpus.toDecimalPlaces(2).toNumber(),
    estimatedMonthlyPension: monthlyPension.toDecimalPlaces(2).toNumber(),
  };
}

export interface SsyInput {
  readonly annualDeposit: number; // Rs 250 to Rs 1,50,000
  readonly girlAge: number; // 0 to 10
  readonly startYear: number;
  readonly annualRate?: number; // default 8.2% (Q3 FY 2026-27)
}

export interface SsyYearRow {
  readonly yearNumber: number;
  readonly calendarYear: number;
  readonly deposit: number;
  readonly interest: number;
  readonly closingBalance: number;
}

export interface SsyResult {
  readonly maturityYear: number;
  readonly totalDeposited: number;
  readonly totalInterest: number;
  readonly maturityAmount: number;
  readonly schedule: readonly SsyYearRow[];
}

/**
 * Sukanya Samriddhi Yojana (SSY):
 * Deposits made for 15 years; account matures at 21 years from opening.
 * Yearly compounding at 8.2% p.a. (NSI / DoP SB Order 12/2026).
 */
export function calculateSsy(input: SsyInput): SsyResult {
  const deposit = new Decimal(Math.max(0, input.annualDeposit));
  const rate = new Decimal(input.annualRate ?? INDIA_FINANCE_RULES.smallSavings.ssy.rate).div(100);
  const depositYears = INDIA_FINANCE_RULES.smallSavings.ssy.depositYears;
  const maturityYears = INDIA_FINANCE_RULES.smallSavings.ssy.maturityYears;

  let balance = new Decimal(0);
  let totalDeposited = new Decimal(0);
  let totalInterest = new Decimal(0);
  const schedule: SsyYearRow[] = [];

  for (let yr = 1; yr <= maturityYears; yr++) {
    const yrDeposit = yr <= depositYears ? deposit : new Decimal(0);
    totalDeposited = totalDeposited.plus(yrDeposit);
    const interest = balance.plus(yrDeposit).times(rate);
    balance = balance.plus(yrDeposit).plus(interest);
    totalInterest = totalInterest.plus(interest);

    schedule.push({
      yearNumber: yr,
      calendarYear: input.startYear + yr - 1,
      deposit: yrDeposit.toDecimalPlaces(2).toNumber(),
      interest: interest.toDecimalPlaces(2).toNumber(),
      closingBalance: balance.toDecimalPlaces(2).toNumber(),
    });
  }

  return {
    maturityYear: input.startYear + maturityYears,
    totalDeposited: totalDeposited.toDecimalPlaces(2).toNumber(),
    totalInterest: totalInterest.toDecimalPlaces(2).toNumber(),
    maturityAmount: balance.toDecimalPlaces(2).toNumber(),
    schedule,
  };
}
