import { describe, expect, it } from 'vitest';
import {
  calculateCagr,
  calculateCardRewards,
  calculateEpf,
  calculateFd,
  calculateGratuity,
  calculateGst,
  calculateHra,
  calculateIncomeTax,
  calculateInflationGoal,
  calculateLoanEmi,
  calculateLumpsum,
  calculateNps,
  calculatePpf,
  calculateRd,
  calculateSip,
  calculateSsy,
  calculateStepUpSip,
  calculateSwp,
  calculateXirr,
} from './formulas';

const near = (actual: number, expected: number, tolerance = 1): void => {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
};

describe('investments', () => {
  it('SIP matches the annuity-due closed form', () => {
    const r = calculateSip({ monthlyAmount: 10_000, annualReturnRate: 12, years: 10 });
    const i = 0.01;
    const closed = 10_000 * ((Math.pow(1 + i, 120) - 1) / i) * (1 + i);
    near(r.futureValue, closed);
    near(r.futureValue, 2_323_391);
    expect(r.totalInvested).toBe(1_200_000);
    expect(r.schedule).toHaveLength(10);
  });

  it('SIP real value divides by inflation', () => {
    const r = calculateSip({ monthlyAmount: 1_000, annualReturnRate: 10, years: 5, inflationRate: 5 });
    near(r.realFutureValue, r.futureValue / Math.pow(1.05, 5));
  });

  it('step-up SIP with 0% step equals plain SIP', () => {
    const a = calculateStepUpSip({ initialMonthlyAmount: 5_000, annualStepUpRate: 0, annualReturnRate: 12, years: 10 });
    const b = calculateSip({ monthlyAmount: 5_000, annualReturnRate: 12, years: 10 });
    near(a.futureValue, b.futureValue);
  });

  it('step-up SIP raises the SIP each year', () => {
    const r = calculateStepUpSip({
      initialMonthlyAmount: 10_000,
      annualStepUpRate: 10,
      annualReturnRate: 12,
      years: 3,
    });
    expect(r.schedule.map(row => row.monthlySip)).toEqual([10_000, 11_000, 12_100]);
    expect(r.totalInvested).toBe(12 * (10_000 + 11_000 + 12_100));
  });

  it('lumpsum compounds yearly', () => {
    expect(calculateLumpsum({ principal: 100_000, annualReturnRate: 10, years: 3 }).futureValue).toBe(133_100);
  });

  it('SWP with zero return lasts corpus / withdrawal months', () => {
    const r = calculateSwp({ initialCorpus: 120_000, monthlyWithdrawal: 10_000, annualReturnRate: 0, years: 2 });
    expect(r.monthsLasted).toBe(12);
    expect(r.depleted).toBe(true);
    expect(r.totalWithdrawn).toBe(120_000);
  });

  it('SWP that earns more than it pays never runs out', () => {
    const r = calculateSwp({ initialCorpus: 1_000_000, monthlyWithdrawal: 5_000, annualReturnRate: 8, years: 10 });
    expect(r.depleted).toBe(false);
    expect(r.monthsLasted).toBe(120);
    expect(r.finalBalance).toBeGreaterThan(1_000_000);
  });

  it('CAGR doubles in 5 years at about 14.87%', () => {
    expect(calculateCagr({ initialValue: 100, finalValue: 200, years: 5 }).cagrPercent).toBe(14.87);
    expect(calculateCagr({ initialValue: 0, finalValue: 200, years: 5 }).cagrPercent).toBeNull();
  });

  it('XIRR over exactly 365 days equals the simple return', () => {
    const r = calculateXirr([
      { date: '2021-01-01', amount: -10_000 },
      { date: '2022-01-01', amount: 11_000 },
    ]);
    expect(r.xirrPercent).toBe(10);
  });

  it('XIRR matches Excel for an uneven series', () => {
    // Excel: XIRR({-10000,2750,4250,3250,2750},{2008-01-01,2008-03-01,2008-10-30,2009-02-15,2009-04-01}) = 37.34%
    const r = calculateXirr([
      { date: '2008-01-01', amount: -10_000 },
      { date: '2008-03-01', amount: 2_750 },
      { date: '2008-10-30', amount: 4_250 },
      { date: '2009-02-15', amount: 3_250 },
      { date: '2009-04-01', amount: 2_750 },
    ]);
    near(r.xirrPercent ?? 0, 37.34, 0.01);
  });

  it('XIRR rejects one-sided cash flows', () => {
    const r = calculateXirr([
      { date: '2021-01-01', amount: -1 },
      { date: '2022-01-01', amount: -1 },
    ]);
    expect(r.xirrPercent).toBeNull();
    expect(r.error).toBeTruthy();
  });

  it('inflation goal grows the cost and solves the SIP', () => {
    const r = calculateInflationGoal({
      currentGoalCost: 1_000_000,
      years: 10,
      inflationRate: 6,
      expectedReturnRate: 12,
    });
    near(r.futureGoalCost, 1_000_000 * Math.pow(1.06, 10));
    const check = calculateSip({ monthlyAmount: r.requiredMonthlySip, annualReturnRate: 12, years: 10 });
    near(check.futureValue, r.futureGoalCost, 5);
  });
});

describe('savings and deposits', () => {
  it('FD compounds quarterly', () => {
    const r = calculateFd({ principal: 100_000, annualRate: 7, years: 1 });
    near(r.maturityAmount, 100_000 * Math.pow(1.0175, 4), 0.01);
    expect(r.effectiveAnnualYield).toBe(7.19);
  });

  it('RD follows the bank quarterly formula', () => {
    const r = calculateRd({ monthlyDeposit: 1_000, annualRate: 6.7, months: 12 });
    let expected = 0;
    for (let k = 1; k <= 12; k++) expected += 1_000 * Math.pow(1 + 0.067 / 4, (12 - k + 1) / 3);
    near(r.maturityAmount, expected, 0.01);
    expect(r.totalDeposited).toBe(12_000);
  });

  it('PPF: Rs 1.5 lakh a year for 15 years at 7.1% is about Rs 40.68 lakh', () => {
    const r = calculatePpf({ annualDeposit: 150_000, years: 15, annualRate: 7.1 });
    near(r.maturityAmount, 4_068_209, 2);
    expect(r.totalDeposited).toBe(2_250_000);
  });

  it('SSY deposits 15 years and matures at 21', () => {
    const r = calculateSsy({ annualDeposit: 150_000, girlAge: 5, startYear: 2026, annualRate: 8.2 });
    const after15 = 150_000 * ((Math.pow(1.082, 15) - 1) / 0.082) * 1.082;
    near(r.maturityAmount, after15 * Math.pow(1.082, 6), 1);
    expect(r.totalDeposited).toBe(2_250_000);
    expect(r.maturityYear).toBe(2047);
    expect(r.schedule).toHaveLength(21);
  });

  it('EPF removes the capped EPS share from the employer part', () => {
    const r = calculateEpf({
      monthlyBasicDa: 30_000,
      currentAge: 30,
      retirementAge: 31,
      employeePercent: 12,
      annualSalaryIncreasePercent: 0,
      annualRate: 0,
    });
    expect(r.totalEmployeeContribution).toBe(43_200);
    expect(r.totalEmployerEpfContribution).toBe(12 * (3_600 - 1_250));
    expect(r.maturityCorpus).toBe(43_200 + 12 * 2_350);
  });

  it('NPS splits the corpus into lump sum and annuity', () => {
    const r = calculateNps({
      monthlyContribution: 5_000,
      currentAge: 30,
      retirementAge: 60,
      expectedReturnRate: 10,
      annuityPercent: 40,
      expectedAnnuityRate: 6,
    });
    near(r.annuityCorpus, r.totalCorpus * 0.4, 0.02);
    near(r.lumpSumWithdrawal + r.annuityCorpus, r.totalCorpus, 0.02);
    near(r.estimatedMonthlyPension, (r.annuityCorpus * 0.06) / 12, 0.02);
  });
});

describe('loans', () => {
  it('EMI of Rs 50 lakh at 8.5% for 240 months is about Rs 43,391', () => {
    const r = calculateLoanEmi({ principal: 5_000_000, annualRate: 8.5, tenureMonths: 240 });
    near(r.monthlyEmi, 43_391, 1);
    near(r.totalPayment, r.monthlyEmi * 240, 5);
    expect(r.actualTenureMonths).toBe(240);
  });

  it('zero-rate loan splits the principal evenly', () => {
    expect(calculateLoanEmi({ principal: 120_000, annualRate: 0, tenureMonths: 12 }).monthlyEmi).toBe(10_000);
  });

  it('prepayment with reduce-tenure shortens the loan and saves interest', () => {
    const r = calculateLoanEmi({
      principal: 5_000_000,
      annualRate: 8.5,
      tenureMonths: 240,
      prepayment: { amount: 500_000, atMonth: 12, mode: 'reduce-tenure' },
    });
    expect(r.actualTenureMonths).toBeLessThan(240);
    expect(r.interestSaved).toBeGreaterThan(0);
    expect(r.revisedMonthlyEmi).toBe(r.monthlyEmi);
  });

  it('prepayment with reduce-emi lowers the EMI and keeps the tenure', () => {
    const r = calculateLoanEmi({
      principal: 5_000_000,
      annualRate: 8.5,
      tenureMonths: 240,
      prepayment: { amount: 500_000, atMonth: 12, mode: 'reduce-emi' },
    });
    expect(r.revisedMonthlyEmi).toBeLessThan(r.monthlyEmi);
    expect(r.actualTenureMonths).toBe(240);
  });
});

describe('income tax TY 2026-27', () => {
  const tax = (gross: number, deductions = 0) =>
    calculateIncomeTax({ grossIncome: gross, isSalaried: true, ageGroup: 'below60', oldRegimeDeductions: deductions });

  it('salary of Rs 12.75 lakh pays nil tax in the new regime', () => {
    expect(tax(1_275_000).newRegime.totalTax).toBe(0);
  });

  it('salary of Rs 13 lakh gets marginal relief on the rebate', () => {
    const r = tax(1_300_000).newRegime;
    expect(r.taxableIncome).toBe(1_225_000);
    expect(r.slabTax).toBe(63_750);
    expect(r.taxAfterRebate).toBe(25_000);
    expect(r.totalTax).toBe(26_000);
  });

  it('new regime slab tax at Rs 24 lakh taxable', () => {
    const r = calculateIncomeTax({
      grossIncome: 2_400_000,
      isSalaried: false,
      ageGroup: 'below60',
      oldRegimeDeductions: 0,
    });
    expect(r.newRegime.slabTax).toBe(300_000);
    expect(r.newRegime.totalTax).toBe(312_000);
  });

  it('old regime with Rs 1.5 lakh deductions on Rs 10 lakh salary', () => {
    const r = tax(1_000_000, 150_000).oldRegime;
    expect(r.taxableIncome).toBe(800_000);
    expect(r.slabTax).toBe(72_500);
    expect(r.totalTax).toBe(75_400);
  });

  it('old regime rebate makes Rs 5 lakh taxable nil', () => {
    expect(tax(550_000).oldRegime.totalTax).toBe(0);
  });

  it('surcharge marginal relief just above Rs 50 lakh (new regime)', () => {
    const r = calculateIncomeTax({
      grossIncome: 5_010_000,
      isSalaried: false,
      ageGroup: 'below60',
      oldRegimeDeductions: 0,
    });
    // Slab tax at 50 L = 10,80,000. Tax + surcharge cannot exceed that + Rs 10,000 income above 50 L.
    expect(r.newRegime.slabTax).toBe(1_083_000);
    expect(r.newRegime.slabTax + r.newRegime.surcharge).toBe(1_090_000);
  });

  it('recommends the cheaper regime', () => {
    expect(tax(1_500_000, 0).recommended).toBe('new');
    expect(tax(1_500_000, 800_000).recommended).toBe('old');
  });
});

describe('HRA, gratuity, GST and card rewards', () => {
  it('HRA exemption is the smallest of the three limits', () => {
    const r = calculateHra({
      basicPlusDaAnnual: 600_000,
      hraReceivedAnnual: 300_000,
      rentPaidAnnual: 240_000,
      isMetro: true,
    });
    expect(r.exemptHra).toBe(180_000);
    expect(r.taxableHra).toBe(120_000);
    const nonMetro = calculateHra({
      basicPlusDaAnnual: 600_000,
      hraReceivedAnnual: 300_000,
      rentPaidAnnual: 400_000,
      isMetro: false,
    });
    expect(nonMetro.exemptHra).toBe(240_000);
  });

  it('gratuity rounds service over 6 months up when covered by the Act', () => {
    const r = calculateGratuity({ lastMonthlyBasicDa: 50_000, yearsOfService: 10, extraMonths: 7, coveredByAct: true });
    expect(r.countedYears).toBe(11);
    near(r.gratuityAmount, (50_000 * 15 * 11) / 26, 0.01);
    const notCovered = calculateGratuity({
      lastMonthlyBasicDa: 50_000,
      yearsOfService: 10,
      extraMonths: 7,
      coveredByAct: false,
    });
    expect(notCovered.gratuityAmount).toBe(250_000);
  });

  it('gratuity above Rs 20 lakh is taxable for private employees only', () => {
    const r = calculateGratuity({ lastMonthlyBasicDa: 200_000, yearsOfService: 30, coveredByAct: true });
    expect(r.taxExemptAmount).toBe(2_000_000);
    expect(r.taxableAmount).toBeGreaterThan(0);
    const gov = calculateGratuity({
      lastMonthlyBasicDa: 200_000,
      yearsOfService: 30,
      coveredByAct: true,
      isGovernmentEmployee: true,
    });
    expect(gov.taxableAmount).toBe(0);
  });

  it('GST add and remove are inverse', () => {
    const add = calculateGst({ amount: 1_000, gstRatePercent: 18, mode: 'add' });
    expect(add.totalAmount).toBe(1_180);
    expect(add.cgst).toBe(90);
    const remove = calculateGst({ amount: 1_180, gstRatePercent: 18, mode: 'remove' });
    expect(remove.baseAmount).toBe(1_000);
    expect(remove.igst).toBe(180);
  });

  it('card rewards subtract the fee unless waived', () => {
    const base = {
      categories: [{ label: 'All', monthlySpend: 10_000, pointsPer100: 2 }],
      pointValueInr: 0.25,
      annualFee: 500,
      annualMilestoneBonusInr: 0,
    };
    const paid = calculateCardRewards({ ...base, feeWaiverSpend: 200_000 });
    expect(paid.totalAnnualPoints).toBe(2_400);
    expect(paid.netRewardValueInr).toBe(100);
    const waived = calculateCardRewards({ ...base, feeWaiverSpend: 100_000 });
    expect(waived.feeWaived).toBe(true);
    expect(waived.netRewardValueInr).toBe(600);
  });
});
