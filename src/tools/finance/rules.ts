/**
 * Versioned official India finance rules and statutory rates for TY/FY 2026-27.
 * Every statutory rate carries its official source URL and verification date.
 */

export interface RateSource {
  readonly label: string;
  readonly url: string;
  readonly checkedOn: string;
  readonly validFrom: string;
  readonly validTo: string | null;
}

export interface TaxSlab {
  readonly upto: number | null; // null means infinity
  readonly rate: number; // percentage, e.g. 5 for 5%
}

export interface SurchargeBracket {
  readonly above: number;
  readonly rate: number;
}

export const INDIA_FINANCE_RULES = {
  taxYear: 'TY 2026-27 (FY 2026-27)',
  incomeTax: {
    /**
     * Income-tax Act, 2025 takes effect from 1 April 2026 (TY 2026-27 = FY 2026-27).
     * Budget 2026-27 kept personal income tax slabs unchanged from enacted s.202 / First Schedule.
     */
    source: {
      label: 'Union Budget 2026-27 Memorandum & PIB PRID 2221458 (Income-tax Act, 2025 s.202)',
      url: 'https://www.indiabudget.gov.in/doc/memo.pdf',
      checkedOn: '2026-12-09',
      validFrom: '2026-04-01',
      validTo: '2027-03-31',
    } satisfies RateSource,
    cessRate: 4,
    roundToNearest: 10,
    newRegime: {
      standardDeductionSalaried: 75_000,
      rebateIncomeLimit: 1_200_000,
      maxRebate: 60_000,
      slabs: [
        { upto: 400_000, rate: 0 },
        { upto: 800_000, rate: 5 },
        { upto: 1_200_000, rate: 10 },
        { upto: 1_600_000, rate: 15 },
        { upto: 2_000_000, rate: 20 },
        { upto: 2_400_000, rate: 25 },
        { upto: null, rate: 30 },
      ] satisfies readonly TaxSlab[],
      // New regime caps surcharge at 25% above Rs 2 crore (no 37% tier).
      surcharge: [
        { above: 5_000_000, rate: 10 },
        { above: 10_000_000, rate: 15 },
        { above: 20_000_000, rate: 25 },
      ] satisfies readonly SurchargeBracket[],
    },
    oldRegime: {
      standardDeductionSalaried: 50_000,
      rebateIncomeLimit: 500_000,
      maxRebate: 12_500,
      slabsByAge: {
        below60: [
          { upto: 250_000, rate: 0 },
          { upto: 500_000, rate: 5 },
          { upto: 1_000_000, rate: 20 },
          { upto: null, rate: 30 },
        ] satisfies readonly TaxSlab[],
        senior60to79: [
          { upto: 300_000, rate: 0 },
          { upto: 500_000, rate: 5 },
          { upto: 1_000_000, rate: 20 },
          { upto: null, rate: 30 },
        ] satisfies readonly TaxSlab[],
        superSenior80Plus: [
          { upto: 500_000, rate: 0 },
          { upto: 1_000_000, rate: 20 },
          { upto: null, rate: 30 },
        ] satisfies readonly TaxSlab[],
      },
      surcharge: [
        { above: 5_000_000, rate: 10 },
        { above: 10_000_000, rate: 15 },
        { above: 20_000_000, rate: 25 },
        { above: 50_000_000, rate: 37 },
      ] satisfies readonly SurchargeBracket[],
    },
  },
  smallSavings: {
    quarterLabel: 'Q3 FY 2026-27 (1 Oct to 31 Dec 2026)',
    ppf: {
      rate: 7.1,
      minAnnualDeposit: 500,
      maxAnnualDeposit: 150_000,
      baseTermYears: 15,
      source: {
        label: 'National Savings Institute (NSI) PPF Interest Rates & DoP SB Order 12/2026',
        url: 'https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=178',
        checkedOn: '2026-12-09',
        validFrom: '2026-10-01',
        validTo: '2026-12-31',
      } satisfies RateSource,
    },
    ssy: {
      rate: 8.2,
      minAnnualDeposit: 250,
      maxAnnualDeposit: 150_000,
      depositYears: 15,
      maturityYears: 21,
      source: {
        label: 'National Savings Institute (NSI) Sukanya Samriddhi Account & DoP SB Order 12/2026',
        url: 'https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=179',
        checkedOn: '2026-12-09',
        validFrom: '2026-10-01',
        validTo: '2026-12-31',
      } satisfies RateSource,
    },
    postOfficeRd5Year: {
      rate: 6.7,
      source: {
        label: 'Department of Posts SB Order 12/2026 (Q3 FY 2026-27)',
        url: 'https://utilities.cept.gov.in/dop/pdfbind.ashx?id=15533',
        checkedOn: '2026-12-09',
        validFrom: '2026-10-01',
        validTo: '2026-12-31',
      } satisfies RateSource,
    },
  },
  epf: {
    rate: 8.25,
    statutoryWageCeilingMonthly: 15_000,
    epsRate: 8.33,
    epsMonthlyCap: 1_250,
    source: {
      label: 'EPFO CBT Recommendation FY 2025-26 (PIB PRID 2234502)',
      url: 'https://pib.gov.in/PressReleseDetailm.aspx?PRID=2234502',
      checkedOn: '2026-12-09',
      validFrom: '2025-04-01',
      validTo: '2026-03-31',
    } satisfies RateSource,
  },
  gst: {
    // 56th GST Council (effective 22 Sep 2025): 5% merit, 18% standard, 40% de-merit + special rates.
    standardSlabs: [0, 0.25, 1.5, 3, 5, 18, 40] as const,
    source: {
      label: '56th GST Council Recommendations (PIB PRID 2163555, effective 22 Sep 2025)',
      url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2163555',
      checkedOn: '2026-12-09',
      validFrom: '2025-09-22',
      validTo: null,
    } satisfies RateSource,
  },
  hra: {
    // Income-tax Rules 2026 list 8 metro cities for 50% HRA limit (old regime only).
    metros: ['Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad', 'Pune', 'Ahmedabad'] as const,
    metroRate: 0.5,
    nonMetroRate: 0.4,
    rentDeductionRate: 0.1,
    source: {
      label: 'Income-tax Act, 2025 & Income-tax Rules 2026 (Old Regime HRA Exemption)',
      url: 'https://www.indiabudget.gov.in/doc/memo.pdf',
      checkedOn: '2026-12-09',
      validFrom: '2026-04-01',
      validTo: null,
    } satisfies RateSource,
  },
  gratuity: {
    privateTaxExemptLimit: 2_000_000,
    minServiceYearsRegular: 5,
    minServiceYearsFixedTerm: 1,
    source: {
      label: 'Payment of Gratuity Act, 1972 / Code on Social Security, 2020 (Rs 20 lakh private exemption)',
      url: 'https://labour.gov.in/',
      checkedOn: '2026-12-09',
      validFrom: '2019-03-29',
      validTo: null,
    } satisfies RateSource,
  },
} as const;
