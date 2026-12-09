import Decimal from 'decimal.js';

export type PrepaymentMode = 'reduce-tenure' | 'reduce-emi';

export interface LoanPrepayment {
  readonly amount: number;
  readonly atMonth: number; // 1-indexed month when lumpsum prepayment is made
  readonly mode: PrepaymentMode;
}

export interface LoanEmiInput {
  readonly principal: number;
  readonly annualRate: number; // %
  readonly tenureMonths: number;
  readonly prepayment?: LoanPrepayment;
}

export interface LoanYearRow {
  readonly year: number;
  readonly principalPaid: number;
  readonly interestPaid: number;
  readonly prepaymentPaid: number;
  readonly endingBalance: number;
}

export interface LoanEmiResult {
  readonly monthlyEmi: number;
  readonly revisedMonthlyEmi: number;
  readonly originalTotalInterest: number;
  readonly totalInterest: number;
  readonly interestSaved: number;
  readonly totalPayment: number;
  readonly originalTenureMonths: number;
  readonly actualTenureMonths: number;
  readonly monthsSaved: number;
  readonly schedule: readonly LoanYearRow[];
}

function computeBaseEmi(principal: Decimal, monthlyRate: Decimal, months: number): Decimal {
  if (principal.lte(0) || months <= 0) return new Decimal(0);
  if (monthlyRate.eq(0)) return principal.div(months);
  const factor = new Decimal(1).plus(monthlyRate).pow(months);
  return principal.times(monthlyRate).times(factor).div(factor.minus(1));
}

/**
 * Standard reducing-balance loan EMI (home, car or personal loan) with optional part-prepayment.
 * EMI = P * r * (1 + r)^n / ((1 + r)^n - 1), where r = annualRate / 12 / 100.
 */
export function calculateLoanEmi(input: LoanEmiInput): LoanEmiResult {
  const P = new Decimal(Math.max(0, input.principal));
  const r = new Decimal(Math.max(0, input.annualRate)).div(12).div(100);
  const n = Math.max(0, Math.floor(input.tenureMonths));

  if (P.lte(0) || n === 0) {
    return {
      monthlyEmi: 0,
      revisedMonthlyEmi: 0,
      originalTotalInterest: 0,
      totalInterest: 0,
      interestSaved: 0,
      totalPayment: 0,
      originalTenureMonths: n,
      actualTenureMonths: 0,
      monthsSaved: 0,
      schedule: [],
    };
  }

  const baseEmi = computeBaseEmi(P, r, n);
  const originalTotalInterest = baseEmi.times(n).minus(P);

  const prepay = input.prepayment && input.prepayment.amount > 0 ? input.prepayment : null;
  let currentEmi = baseEmi;
  let balance = P;
  let totalInterest = new Decimal(0);
  let totalPayment = new Decimal(0);
  let actualMonths = 0;

  const schedule: LoanYearRow[] = [];
  let yrPrincipal = new Decimal(0);
  let yrInterest = new Decimal(0);
  let yrPrepay = new Decimal(0);

  for (let m = 1; m <= n && balance.gt(0.005); m++) {
    const interest = balance.times(r);
    let principalComponent = currentEmi.minus(interest);
    if (principalComponent.gt(balance)) {
      principalComponent = balance;
    }
    const emiPaid = interest.plus(principalComponent);
    balance = balance.minus(principalComponent);
    totalInterest = totalInterest.plus(interest);
    totalPayment = totalPayment.plus(emiPaid);
    yrPrincipal = yrPrincipal.plus(principalComponent);
    yrInterest = yrInterest.plus(interest);
    actualMonths = m;

    if (prepay && m === prepay.atMonth && balance.gt(0.005)) {
      const actualPrepay = Decimal.min(balance, new Decimal(prepay.amount));
      balance = balance.minus(actualPrepay);
      totalPayment = totalPayment.plus(actualPrepay);
      yrPrepay = yrPrepay.plus(actualPrepay);

      if (prepay.mode === 'reduce-emi' && balance.gt(0.005)) {
        const remainingMonths = n - m;
        if (remainingMonths > 0) {
          currentEmi = computeBaseEmi(balance, r, remainingMonths);
        }
      }
    }

    const isYearEnd = m % 12 === 0 || balance.lte(0.005) || m === n;
    if (isYearEnd) {
      schedule.push({
        year: Math.ceil(m / 12),
        principalPaid: yrPrincipal.toDecimalPlaces(2).toNumber(),
        interestPaid: yrInterest.toDecimalPlaces(2).toNumber(),
        prepaymentPaid: yrPrepay.toDecimalPlaces(2).toNumber(),
        endingBalance: Decimal.max(0, balance).toDecimalPlaces(2).toNumber(),
      });
      yrPrincipal = new Decimal(0);
      yrInterest = new Decimal(0);
      yrPrepay = new Decimal(0);
    }
  }

  const interestSaved = Decimal.max(0, originalTotalInterest.minus(totalInterest));

  return {
    monthlyEmi: baseEmi.toDecimalPlaces(2).toNumber(),
    revisedMonthlyEmi: currentEmi.toDecimalPlaces(2).toNumber(),
    originalTotalInterest: originalTotalInterest.toDecimalPlaces(2).toNumber(),
    totalInterest: totalInterest.toDecimalPlaces(2).toNumber(),
    interestSaved: interestSaved.toDecimalPlaces(2).toNumber(),
    totalPayment: totalPayment.toDecimalPlaces(2).toNumber(),
    originalTenureMonths: n,
    actualTenureMonths: actualMonths,
    monthsSaved: Math.max(0, n - actualMonths),
    schedule,
  };
}
