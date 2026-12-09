// Field definitions and result builders for every finance calculator.
// Pure TypeScript (no React) so it can be unit tested; FinanceTool.tsx renders it.
import { formatINR, formatIndianNumber, formatPercent } from './format';
import { INDIA_FINANCE_RULES } from './rules';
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
  type CashFlowEntry,
  type GstMode,
  type PrepaymentMode,
  type TaxAgeGroup,
} from './formulas';

export interface NumberField {
  readonly kind: 'number';
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly integer?: boolean;
}

export interface SelectField {
  readonly kind: 'select';
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly default: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
}

export interface CheckboxField {
  readonly kind: 'checkbox';
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly default: boolean;
}

export interface TextareaField {
  readonly kind: 'textarea';
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly default: string;
}

export type Field = NumberField | SelectField | CheckboxField | TextareaField;

export interface ResultItem {
  readonly label: string;
  readonly value: string;
}

export interface ResultTable {
  readonly caption: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export interface CalcOutput {
  readonly summary: readonly ResultItem[];
  readonly notes?: readonly string[];
  readonly tables?: readonly ResultTable[];
  readonly error?: string;
}

export interface ParsedValues {
  num(name: string): number;
  str(name: string): string;
  bool(name: string): boolean;
}

export interface FieldError {
  readonly name: string;
  readonly label: string;
  readonly message: string;
}

export interface CalculatorConfig {
  readonly slug: string;
  readonly fields: readonly Field[];
  compute(values: ParsedValues): CalcOutput;
}

const inr = (n: number): string => formatINR(n);
const pct = (n: number): string => formatPercent(n);

function num(
  name: string,
  label: string,
  def: number,
  min: number,
  max: number,
  extra: { hint?: string; integer?: boolean } = {},
): NumberField {
  return { kind: 'number', name, label, default: def, min, max, ...extra };
}

function check(name: string, label: string, def: boolean, hint?: string): CheckboxField {
  return hint ? { kind: 'checkbox', name, label, default: def, hint } : { kind: 'checkbox', name, label, default: def };
}

export function defaultRaw(config: CalculatorConfig): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of config.fields) {
    if (f.kind === 'number') out[f.name] = String(f.default);
    else if (f.kind === 'checkbox') out[f.name] = f.default ? '1' : '0';
    else out[f.name] = f.default;
  }
  return out;
}

/** Validates raw string inputs against the field rules. Never throws. */
export function parseValues(
  config: CalculatorConfig,
  raw: Readonly<Record<string, string>>,
): { values: ParsedValues; errors: FieldError[] } {
  const nums = new Map<string, number>();
  const strs = new Map<string, string>();
  const errors: FieldError[] = [];
  const defaults = defaultRaw(config);

  for (const f of config.fields) {
    const value = raw[f.name] ?? defaults[f.name] ?? '';
    if (f.kind === 'number') {
      const cleaned = value.replace(/[,\s]/g, '');
      const n = Number(cleaned);
      let message: string | null = null;
      if (cleaned === '') message = 'Enter a value.';
      else if (!Number.isFinite(n)) message = 'Enter a number, for example 1,00,000.';
      else if (n < f.min || n > f.max)
        message = `Enter a value from ${formatIndianNumber(f.min)} to ${formatIndianNumber(f.max)}.`;
      else if (f.integer && !Number.isInteger(n)) message = 'Enter a whole number.';
      if (message) errors.push({ name: f.name, label: f.label, message });
      else nums.set(f.name, n);
    } else if (f.kind === 'select') {
      strs.set(f.name, f.options.some(o => o.value === value) ? value : f.default);
    } else if (f.kind === 'checkbox') {
      strs.set(f.name, value === '1' ? '1' : '0');
    } else {
      strs.set(f.name, value);
    }
  }

  return {
    values: {
      num: name => nums.get(name) ?? 0,
      str: name => strs.get(name) ?? '',
      bool: name => strs.get(name) === '1',
    },
    errors,
  };
}

const RATE_HINT = 'Yearly rate in percent.';

const sip: CalculatorConfig = {
  slug: 'sip',
  fields: [
    num('amount', 'Monthly investment (Rs)', 10_000, 100, 10_000_000),
    num('rate', 'Expected yearly return (%)', 12, 0, 50, { hint: RATE_HINT }),
    num('years', 'Period (years)', 10, 1, 50, { integer: true }),
    num('inflation', 'Inflation (%)', 6, 0, 20, { hint: 'Used to show the value in today’s money.' }),
  ],
  compute(v) {
    const r = calculateSip({
      monthlyAmount: v.num('amount'),
      annualReturnRate: v.num('rate'),
      years: v.num('years'),
      inflationRate: v.num('inflation'),
    });
    return {
      summary: [
        { label: 'Total invested', value: inr(r.totalInvested) },
        { label: 'Estimated returns', value: inr(r.estimatedReturns) },
        { label: 'Future value', value: inr(r.futureValue) },
        { label: 'Future value in today’s money', value: inr(r.realFutureValue) },
      ],
      tables: [
        {
          caption: 'Year-by-year growth',
          columns: ['Year', 'Invested', 'Value', 'Gain'],
          rows: r.schedule.map(row => [String(row.year), inr(row.invested), inr(row.value), inr(row.gain)]),
        },
      ],
    };
  },
};

const stepUpSip: CalculatorConfig = {
  slug: 'step-up-sip',
  fields: [
    num('amount', 'Starting monthly investment (Rs)', 10_000, 100, 10_000_000),
    num('stepUp', 'Yearly step-up (%)', 10, 0, 100, { hint: 'How much the SIP rises each year.' }),
    num('rate', 'Expected yearly return (%)', 12, 0, 50, { hint: RATE_HINT }),
    num('years', 'Period (years)', 15, 1, 50, { integer: true }),
    num('inflation', 'Inflation (%)', 6, 0, 20),
  ],
  compute(v) {
    const r = calculateStepUpSip({
      initialMonthlyAmount: v.num('amount'),
      annualStepUpRate: v.num('stepUp'),
      annualReturnRate: v.num('rate'),
      years: v.num('years'),
      inflationRate: v.num('inflation'),
    });
    return {
      summary: [
        { label: 'Total invested', value: inr(r.totalInvested) },
        { label: 'Estimated returns', value: inr(r.estimatedReturns) },
        { label: 'Future value', value: inr(r.futureValue) },
        { label: 'Future value in today’s money', value: inr(r.realFutureValue) },
        { label: 'Monthly SIP in the last year', value: inr(r.finalMonthlySip) },
      ],
      tables: [
        {
          caption: 'Year-by-year growth',
          columns: ['Year', 'Monthly SIP', 'Invested', 'Value', 'Gain'],
          rows: r.schedule.map(row => [
            String(row.year),
            inr(row.monthlySip),
            inr(row.invested),
            inr(row.value),
            inr(row.gain),
          ]),
        },
      ],
    };
  },
};

const lumpsum: CalculatorConfig = {
  slug: 'lumpsum',
  fields: [
    num('principal', 'Amount invested (Rs)', 100_000, 100, 1_000_000_000),
    num('rate', 'Expected yearly return (%)', 12, 0, 50, { hint: RATE_HINT }),
    num('years', 'Period (years)', 10, 1, 60, { integer: true }),
    num('inflation', 'Inflation (%)', 6, 0, 20),
  ],
  compute(v) {
    const r = calculateLumpsum({
      principal: v.num('principal'),
      annualReturnRate: v.num('rate'),
      years: v.num('years'),
      inflationRate: v.num('inflation'),
    });
    return {
      summary: [
        { label: 'Amount invested', value: inr(r.principal) },
        { label: 'Estimated returns', value: inr(r.estimatedReturns) },
        { label: 'Future value', value: inr(r.futureValue) },
        { label: 'Future value in today’s money', value: inr(r.realFutureValue) },
      ],
      tables: [
        {
          caption: 'Year-by-year growth',
          columns: ['Year', 'Value', 'Gain'],
          rows: r.schedule.map(row => [String(row.year), inr(row.value), inr(row.gain)]),
        },
      ],
    };
  },
};

const swp: CalculatorConfig = {
  slug: 'swp',
  fields: [
    num('corpus', 'Starting corpus (Rs)', 5_000_000, 1_000, 10_000_000_000),
    num('withdrawal', 'Monthly withdrawal (Rs)', 30_000, 100, 100_000_000),
    num('rate', 'Expected yearly return (%)', 8, 0, 50, { hint: RATE_HINT }),
    num('years', 'Period (years)', 20, 1, 60, { integer: true }),
  ],
  compute(v) {
    const r = calculateSwp({
      initialCorpus: v.num('corpus'),
      monthlyWithdrawal: v.num('withdrawal'),
      annualReturnRate: v.num('rate'),
      years: v.num('years'),
    });
    const years = Math.floor(r.monthsLasted / 12);
    const months = r.monthsLasted % 12;
    return {
      summary: [
        { label: 'Total withdrawn', value: inr(r.totalWithdrawn) },
        { label: 'Balance at the end', value: inr(r.finalBalance) },
        { label: 'Withdrawals made', value: `${years} years ${months} months` },
      ],
      notes: [r.depleted ? 'The corpus runs out before the period ends.' : 'The corpus lasts for the whole period.'],
      tables: [
        {
          caption: 'Year-by-year withdrawals',
          columns: ['Year', 'Withdrawn this year', 'Total withdrawn', 'Balance'],
          rows: r.schedule.map(row => [
            String(row.year),
            inr(row.withdrawnThisYear),
            inr(row.totalWithdrawn),
            inr(row.endingBalance),
          ]),
        },
      ],
    };
  },
};

const cagr: CalculatorConfig = {
  slug: 'cagr',
  fields: [
    num('initial', 'Start value (Rs)', 100_000, 1, 10_000_000_000),
    num('final', 'End value (Rs)', 200_000, 0, 10_000_000_000),
    num('years', 'Period (years)', 5, 0.1, 100, { hint: 'Decimals are allowed, for example 2.5.' }),
  ],
  compute(v) {
    const r = calculateCagr({ initialValue: v.num('initial'), finalValue: v.num('final'), years: v.num('years') });
    if (r.cagrPercent === null) return { summary: [], error: 'Enter a start value above zero.' };
    return {
      summary: [
        { label: 'CAGR', value: pct(r.cagrPercent) },
        { label: 'Absolute return', value: pct(r.absoluteReturnPercent ?? 0) },
        { label: 'Total gain', value: inr(r.totalGain) },
      ],
    };
  },
};

export function parseCashFlows(text: string): { entries: CashFlowEntry[]; error?: string } {
  const entries: CashFlowEntry[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').trim();
    if (!line) continue;
    const match = /^(\d{4}-\d{2}-\d{2})\s*[,;\t ]\s*(-?[\d,]+(?:\.\d+)?)$/.exec(line);
    const date = match?.[1];
    const amountText = match?.[2];
    if (!date || !amountText || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
      return { entries, error: `Line ${i + 1}: write a date and an amount, for example 2024-04-01, -10000.` };
    }
    entries.push({ date, amount: Number(amountText.replace(/,/g, '')) });
  }
  return { entries };
}

const xirr: CalculatorConfig = {
  slug: 'xirr',
  fields: [
    {
      kind: 'textarea',
      name: 'flows',
      label: 'Cash flows, one per line',
      hint: 'Write the date (YYYY-MM-DD), a comma, then the amount. Money you invest is negative; money you get back or the current value is positive.',
      default: '2024-01-01, -10000\n2024-07-01, -10000\n2025-01-01, -10000\n2025-12-31, 34000',
    },
  ],
  compute(v) {
    const parsed = parseCashFlows(v.str('flows'));
    if (parsed.error) return { summary: [], error: parsed.error };
    const r = calculateXirr(parsed.entries);
    if (r.xirrPercent === null) return { summary: [], error: r.error ?? 'Could not work out XIRR.' };
    return {
      summary: [
        { label: 'XIRR', value: pct(r.xirrPercent) },
        { label: 'Total invested', value: inr(r.totalOutflow) },
        { label: 'Total received or current value', value: inr(r.totalInflow) },
        { label: 'Net gain', value: inr(r.netProfit) },
      ],
    };
  },
};

const fd: CalculatorConfig = {
  slug: 'fd',
  fields: [
    num('principal', 'Deposit amount (Rs)', 100_000, 1_000, 1_000_000_000),
    num('rate', 'Interest rate (%)', 7, 0, 20, { hint: 'Check your bank’s current rate.' }),
    num('months', 'Period (months)', 12, 1, 240, { integer: true }),
    {
      kind: 'select',
      name: 'compounding',
      label: 'Compounding',
      default: '4',
      options: [
        { value: '4', label: 'Quarterly (most banks)' },
        { value: '12', label: 'Monthly' },
        { value: '2', label: 'Half-yearly' },
        { value: '1', label: 'Yearly' },
      ],
    },
  ],
  compute(v) {
    const m = Number(v.str('compounding'));
    const compounding = m === 1 || m === 2 || m === 12 ? m : 4;
    const r = calculateFd({
      principal: v.num('principal'),
      annualRate: v.num('rate'),
      years: v.num('months') / 12,
      compoundingPerYear: compounding,
    });
    return {
      summary: [
        { label: 'Deposit', value: inr(r.principal) },
        { label: 'Interest earned', value: inr(r.totalInterest) },
        { label: 'Maturity value', value: inr(r.maturityAmount) },
        { label: 'Effective yearly yield', value: pct(r.effectiveAnnualYield) },
      ],
      notes: [
        'Before tax. Banks may deduct TDS on interest. Some banks pay simple interest on deposits under 6 months.',
      ],
    };
  },
};

const rd: CalculatorConfig = {
  slug: 'rd',
  fields: [
    num('deposit', 'Monthly deposit (Rs)', 5_000, 100, 10_000_000),
    num('rate', 'Interest rate (%)', INDIA_FINANCE_RULES.smallSavings.postOfficeRd5Year.rate, 0, 20, {
      hint: `Default is the Post Office 5-year RD rate for ${INDIA_FINANCE_RULES.smallSavings.quarterLabel}.`,
    }),
    num('months', 'Period (months)', 60, 1, 240, { integer: true }),
  ],
  compute(v) {
    const r = calculateRd({ monthlyDeposit: v.num('deposit'), annualRate: v.num('rate'), months: v.num('months') });
    return {
      summary: [
        { label: 'Total deposited', value: inr(r.totalDeposited) },
        { label: 'Interest earned', value: inr(r.totalInterest) },
        { label: 'Maturity value', value: inr(r.maturityAmount) },
      ],
      notes: ['Before tax. Banks may round the maturity amount differently.'],
    };
  },
};

const ppf: CalculatorConfig = {
  slug: 'ppf',
  fields: [
    num(
      'deposit',
      'Yearly deposit (Rs)',
      150_000,
      INDIA_FINANCE_RULES.smallSavings.ppf.minAnnualDeposit,
      INDIA_FINANCE_RULES.smallSavings.ppf.maxAnnualDeposit,
      {
        hint: 'From Rs 500 to Rs 1,50,000 a year.',
      },
    ),
    num('years', 'Period (years)', 15, 15, 50, { integer: true, hint: '15 years, then extensions of 5 years.' }),
    num('rate', 'Interest rate (%)', INDIA_FINANCE_RULES.smallSavings.ppf.rate, 0, 20, {
      hint: `Current rate for ${INDIA_FINANCE_RULES.smallSavings.quarterLabel}. The government reviews it every quarter.`,
    }),
  ],
  compute(v) {
    const r = calculatePpf({ annualDeposit: v.num('deposit'), years: v.num('years'), annualRate: v.num('rate') });
    return {
      summary: [
        { label: 'Total deposited', value: inr(r.totalDeposited) },
        { label: 'Interest earned', value: inr(r.totalInterest) },
        { label: 'Maturity value', value: inr(r.maturityAmount) },
      ],
      notes: ['PPF interest and maturity are tax-free. Assumes the same rate for the whole period.'],
      tables: [
        {
          caption: 'Year-by-year balance',
          columns: ['Year', 'Deposit', 'Interest', 'Balance'],
          rows: r.schedule.map(row => [String(row.year), inr(row.deposit), inr(row.interest), inr(row.closingBalance)]),
        },
      ],
    };
  },
};

const epf: CalculatorConfig = {
  slug: 'epf',
  fields: [
    num('basic', 'Monthly basic + DA (Rs)', 30_000, 1_000, 10_000_000),
    num('age', 'Current age', 30, 15, 70, { integer: true }),
    num('retire', 'Retirement age', 58, 16, 75, { integer: true }),
    num('employee', 'Your contribution (% of basic + DA)', 12, 0, 100),
    num('hike', 'Yearly salary increase (%)', 5, 0, 50),
    num('balance', 'Current EPF balance (Rs)', 0, 0, 1_000_000_000),
    num('rate', 'EPF interest rate (%)', INDIA_FINANCE_RULES.epf.rate, 0, 20, {
      hint: 'Default is the EPFO rate for FY 2025-26.',
    }),
    check(
      'capEps',
      'Employer EPS share capped at Rs 1,250 a month',
      true,
      'Untick if your employer sends 8.33% of full pay to EPS.',
    ),
  ],
  compute(v) {
    if (v.num('retire') <= v.num('age'))
      return { summary: [], error: 'Retirement age must be more than your current age.' };
    const r = calculateEpf({
      monthlyBasicDa: v.num('basic'),
      currentAge: v.num('age'),
      retirementAge: v.num('retire'),
      employeePercent: v.num('employee'),
      annualSalaryIncreasePercent: v.num('hike'),
      currentBalance: v.num('balance'),
      annualRate: v.num('rate'),
      capEpsAt15k: v.bool('capEps'),
    });
    return {
      summary: [
        { label: 'Your contributions', value: inr(r.totalEmployeeContribution) },
        { label: 'Employer contributions to EPF', value: inr(r.totalEmployerEpfContribution) },
        { label: 'Interest earned', value: inr(r.totalInterest) },
        { label: 'Corpus at retirement', value: inr(r.maturityCorpus) },
      ],
      notes: ['Excludes the EPS pension fund. Assumes the same interest rate every year.'],
      tables: [
        {
          caption: 'Year-by-year balance',
          columns: ['Age', 'Your share', 'Employer share', 'Interest', 'Balance'],
          rows: r.schedule.map(row => [
            String(row.age),
            inr(row.employeeContribution),
            inr(row.employerEpfContribution),
            inr(row.interest),
            inr(row.closingBalance),
          ]),
        },
      ],
    };
  },
};

const nps: CalculatorConfig = {
  slug: 'nps',
  fields: [
    num('amount', 'Monthly contribution (Rs)', 5_000, 100, 10_000_000),
    num('age', 'Current age', 30, 18, 70, { integer: true }),
    num('retire', 'Exit age', 60, 19, 85, { integer: true }),
    num('rate', 'Expected yearly return (%)', 10, 0, 30, { hint: RATE_HINT }),
    num('annuity', 'Share used to buy an annuity (%)', 40, 0, 100, {
      hint: 'At normal exit, at least 40% usually buys an annuity. Check current PFRDA rules.',
    }),
    num('annuityRate', 'Expected annuity rate (%)', 6, 0, 20),
  ],
  compute(v) {
    if (v.num('retire') <= v.num('age')) return { summary: [], error: 'Exit age must be more than your current age.' };
    const r = calculateNps({
      monthlyContribution: v.num('amount'),
      currentAge: v.num('age'),
      retirementAge: v.num('retire'),
      expectedReturnRate: v.num('rate'),
      annuityPercent: v.num('annuity'),
      expectedAnnuityRate: v.num('annuityRate'),
    });
    return {
      summary: [
        { label: 'Total invested', value: inr(r.totalInvested) },
        { label: 'Total corpus', value: inr(r.totalCorpus) },
        { label: 'Lump sum you can take', value: inr(r.lumpSumWithdrawal) },
        { label: 'Used for the annuity', value: inr(r.annuityCorpus) },
        { label: 'Estimated monthly pension', value: inr(r.estimatedMonthlyPension) },
      ],
    };
  },
};

const ssy: CalculatorConfig = {
  slug: 'ssy',
  fields: [
    num(
      'deposit',
      'Yearly deposit (Rs)',
      150_000,
      INDIA_FINANCE_RULES.smallSavings.ssy.minAnnualDeposit,
      INDIA_FINANCE_RULES.smallSavings.ssy.maxAnnualDeposit,
      {
        hint: 'From Rs 250 to Rs 1,50,000 a year.',
      },
    ),
    num('girlAge', 'Girl’s age when the account opens', 5, 0, 10, {
      integer: true,
      hint: 'The account can be opened up to age 10.',
    }),
    num('startYear', 'Year the account opens', 2026, 2000, 2100, { integer: true }),
    num('rate', 'Interest rate (%)', INDIA_FINANCE_RULES.smallSavings.ssy.rate, 0, 20, {
      hint: `Current rate for ${INDIA_FINANCE_RULES.smallSavings.quarterLabel}.`,
    }),
  ],
  compute(v) {
    const r = calculateSsy({
      annualDeposit: v.num('deposit'),
      girlAge: v.num('girlAge'),
      startYear: v.num('startYear'),
      annualRate: v.num('rate'),
    });
    return {
      summary: [
        { label: 'Total deposited', value: inr(r.totalDeposited) },
        { label: 'Interest earned', value: inr(r.totalInterest) },
        { label: 'Maturity value', value: inr(r.maturityAmount) },
        { label: 'Maturity year', value: String(r.maturityYear) },
        {
          label: 'Girl’s age at maturity',
          value: String(v.num('girlAge') + INDIA_FINANCE_RULES.smallSavings.ssy.maturityYears),
        },
      ],
      notes: ['Interest and maturity are tax-free. Assumes the same rate for the whole period.'],
      tables: [
        {
          caption: 'Year-by-year balance',
          columns: ['Year', 'Deposit', 'Interest', 'Balance'],
          rows: r.schedule.map(row => [
            String(row.calendarYear),
            inr(row.deposit),
            inr(row.interest),
            inr(row.closingBalance),
          ]),
        },
      ],
    };
  },
};

function loanConfig(
  slug: string,
  d: { principal: number; rate: number; years: number; maxYears: number },
): CalculatorConfig {
  return {
    slug,
    fields: [
      num('principal', 'Loan amount (Rs)', d.principal, 1_000, 1_000_000_000),
      num('rate', 'Interest rate (%)', d.rate, 0, 40, { hint: RATE_HINT }),
      num('years', 'Tenure (years)', d.years, 1, d.maxYears, { integer: true }),
      num('prepay', 'Part prepayment (Rs)', 0, 0, 1_000_000_000, { hint: 'Leave 0 for no prepayment.' }),
      num('prepayMonth', 'Prepayment after EMI number', 12, 1, d.maxYears * 12, { integer: true }),
      {
        kind: 'select',
        name: 'mode',
        label: 'After the prepayment',
        default: 'reduce-tenure',
        options: [
          { value: 'reduce-tenure', label: 'Keep the EMI, shorten the loan' },
          { value: 'reduce-emi', label: 'Keep the end date, lower the EMI' },
        ],
      },
    ],
    compute(v) {
      const months = v.num('years') * 12;
      const prepay = v.num('prepay');
      if (prepay > 0 && v.num('prepayMonth') > months) {
        return { summary: [], error: `The prepayment must come before EMI number ${months + 1}.` };
      }
      const r = calculateLoanEmi({
        principal: v.num('principal'),
        annualRate: v.num('rate'),
        tenureMonths: months,
        ...(prepay > 0
          ? { prepayment: { amount: prepay, atMonth: v.num('prepayMonth'), mode: v.str('mode') as PrepaymentMode } }
          : {}),
      });
      const summary: ResultItem[] = [
        { label: 'Monthly EMI', value: inr(r.monthlyEmi) },
        { label: 'Total interest', value: inr(r.totalInterest) },
        { label: 'Total paid', value: inr(r.totalPayment) },
      ];
      if (prepay > 0) {
        if (v.str('mode') === 'reduce-emi')
          summary.push({ label: 'EMI after prepayment', value: inr(r.revisedMonthlyEmi) });
        summary.push(
          { label: 'Loan ends after', value: `${r.actualTenureMonths} months (${r.monthsSaved} fewer)` },
          { label: 'Interest saved', value: inr(r.interestSaved) },
        );
      }
      return {
        summary,
        tables: [
          {
            caption: 'Year-by-year repayment',
            columns: ['Year', 'Principal', 'Interest', 'Prepayment', 'Balance'],
            rows: r.schedule.map(row => [
              String(row.year),
              inr(row.principalPaid),
              inr(row.interestPaid),
              inr(row.prepaymentPaid),
              inr(row.endingBalance),
            ]),
          },
        ],
      };
    },
  };
}

const incomeTax: CalculatorConfig = {
  slug: 'income-tax',
  fields: [
    num('gross', 'Gross yearly income (Rs)', 1_500_000, 0, 10_000_000_000, {
      hint: 'Salary and other income taxed at slab rates. Leave out capital gains taxed at special rates.',
    }),
    check('salaried', 'I am salaried or a pensioner (standard deduction)', true),
    {
      kind: 'select',
      name: 'age',
      label: 'Age during the tax year',
      default: 'below60',
      hint: 'Age only changes the old regime slabs.',
      options: [
        { value: 'below60', label: 'Below 60' },
        { value: 'senior60to79', label: '60 to 79' },
        { value: 'superSenior80Plus', label: '80 and over' },
      ],
    },
    num('deductions', 'Old regime deductions (Rs)', 150_000, 0, 100_000_000, {
      hint: 'Total of 80C, 80D, 80CCD(1B), exempt HRA, home loan interest and others. Not used in the new regime.',
    }),
  ],
  compute(v) {
    const r = calculateIncomeTax({
      grossIncome: v.num('gross'),
      isSalaried: v.bool('salaried'),
      ageGroup: v.str('age') as TaxAgeGroup,
      oldRegimeDeductions: v.num('deductions'),
    });
    const n = r.newRegime;
    const o = r.oldRegime;
    const verdict =
      r.recommended === 'tie'
        ? 'Both regimes give the same tax.'
        : `The ${r.recommended} regime saves ${inr(r.savings)}.`;
    const row = (label: string, a: number, b: number): string[] => [label, inr(a), inr(b)];
    return {
      summary: [
        { label: 'Tax in the new regime', value: inr(n.totalTax) },
        { label: 'Tax in the old regime', value: inr(o.totalTax) },
        { label: 'Better choice', value: verdict },
      ],
      notes: [
        `Tax year ${INDIA_FINANCE_RULES.taxYear}. The new regime is the default; you can opt out to the old regime.`,
        'This is an estimate. It does not cover capital gains, agricultural income or special-rate income.',
      ],
      tables: [
        {
          caption: 'Regime comparison',
          columns: ['Item', 'New regime', 'Old regime'],
          rows: [
            row('Gross income', n.grossIncome, o.grossIncome),
            row('Standard deduction', n.standardDeduction, o.standardDeduction),
            row('Other deductions', n.otherDeductions, o.otherDeductions),
            row('Taxable income', n.taxableIncome, o.taxableIncome),
            row('Tax on slabs', n.slabTax, o.slabTax),
            row('Rebate', n.rebate, o.rebate),
            row('Marginal relief on rebate', n.marginalReliefOnRebate, o.marginalReliefOnRebate),
            row('Surcharge', n.surcharge, o.surcharge),
            row('Health and education cess (4%)', n.cess, o.cess),
            row('Total tax', n.totalTax, o.totalTax),
            ['Effective rate', pct(n.effectiveRatePercent), pct(o.effectiveRatePercent)],
          ],
        },
      ],
    };
  },
};

const hra: CalculatorConfig = {
  slug: 'hra',
  fields: [
    num('basic', 'Yearly basic + DA (Rs)', 600_000, 0, 1_000_000_000),
    num('hra', 'Yearly HRA received (Rs)', 300_000, 0, 1_000_000_000),
    num('rent', 'Yearly rent paid (Rs)', 240_000, 0, 1_000_000_000),
    check('metro', 'I live in a metro city', true, `Metros: ${INDIA_FINANCE_RULES.hra.metros.join(', ')}.`),
  ],
  compute(v) {
    const r = calculateHra({
      basicPlusDaAnnual: v.num('basic'),
      hraReceivedAnnual: v.num('hra'),
      rentPaidAnnual: v.num('rent'),
      isMetro: v.bool('metro'),
    });
    return {
      summary: [
        { label: 'Exempt HRA', value: inr(r.exemptHra) },
        { label: 'Taxable HRA', value: inr(r.taxableHra) },
      ],
      notes: ['HRA exemption is only available in the old regime.'],
      tables: [
        {
          caption: 'The three limits (the smallest is exempt)',
          columns: ['Limit', 'Amount'],
          rows: [
            ['HRA received', inr(r.actualHra)],
            ['Rent paid minus 10% of salary', inr(r.rentMinusTenPercent)],
            [v.bool('metro') ? '50% of salary (metro)' : '40% of salary (non-metro)', inr(r.metroCap)],
          ],
        },
      ],
    };
  },
};

const gratuity: CalculatorConfig = {
  slug: 'gratuity',
  fields: [
    num('wage', 'Last monthly basic + DA (Rs)', 50_000, 0, 100_000_000),
    num('years', 'Completed years of service', 10, 0, 60, { integer: true }),
    num('months', 'Extra months of service', 0, 0, 11, { integer: true }),
    check('covered', 'My employer is covered by the Payment of Gratuity Act', true),
    check('government', 'I am a government employee', false, 'Gratuity is fully tax-free for government employees.'),
  ],
  compute(v) {
    const r = calculateGratuity({
      lastMonthlyBasicDa: v.num('wage'),
      yearsOfService: v.num('years'),
      extraMonths: v.num('months'),
      coveredByAct: v.bool('covered'),
      isGovernmentEmployee: v.bool('government'),
    });
    const notes: string[] = [];
    if (v.num('years') < INDIA_FINANCE_RULES.gratuity.minServiceYearsRegular) {
      notes.push(
        'Gratuity is usually payable only after 5 years of continuous service (1 year for fixed-term employees).',
      );
    }
    return {
      summary: [
        { label: 'Years counted', value: String(r.countedYears) },
        { label: 'Gratuity', value: inr(r.gratuityAmount) },
        { label: 'Tax-free part', value: inr(r.taxExemptAmount) },
        { label: 'Taxable part', value: inr(r.taxableAmount) },
      ],
      notes,
    };
  },
};

const gst: CalculatorConfig = {
  slug: 'gst',
  fields: [
    num('amount', 'Amount (Rs)', 10_000, 0, 10_000_000_000),
    {
      kind: 'select',
      name: 'rate',
      label: 'GST rate',
      default: '18',
      options: INDIA_FINANCE_RULES.gst.standardSlabs.map(rate => ({ value: String(rate), label: `${rate}%` })),
    },
    {
      kind: 'select',
      name: 'mode',
      label: 'Calculation',
      default: 'add',
      options: [
        { value: 'add', label: 'Add GST to the amount' },
        { value: 'remove', label: 'Remove GST from a total that includes it' },
      ],
    },
  ],
  compute(v) {
    const r = calculateGst({
      amount: v.num('amount'),
      gstRatePercent: Number(v.str('rate')),
      mode: v.str('mode') as GstMode,
    });
    return {
      summary: [
        { label: 'Amount before GST', value: formatINR(r.baseAmount, 2) },
        { label: 'GST', value: formatINR(r.gstAmount, 2) },
        { label: 'Total with GST', value: formatINR(r.totalAmount, 2) },
        { label: 'CGST + SGST (within a state)', value: `${formatINR(r.cgst, 2)} + ${formatINR(r.sgst, 2)}` },
        { label: 'IGST (between states)', value: formatINR(r.igst, 2) },
      ],
    };
  },
};

const inflationGoal: CalculatorConfig = {
  slug: 'inflation-goal',
  fields: [
    num('cost', 'Goal cost today (Rs)', 2_000_000, 1_000, 10_000_000_000),
    num('years', 'Years to the goal', 10, 1, 60, { integer: true }),
    num('inflation', 'Inflation (%)', 6, 0, 30),
    num('rate', 'Expected yearly return (%)', 12, 0, 50),
    num('existing', 'Savings already set aside (Rs)', 0, 0, 10_000_000_000),
  ],
  compute(v) {
    const r = calculateInflationGoal({
      currentGoalCost: v.num('cost'),
      years: v.num('years'),
      inflationRate: v.num('inflation'),
      expectedReturnRate: v.num('rate'),
      existingSavings: v.num('existing'),
    });
    return {
      summary: [
        { label: 'Goal cost in the future', value: inr(r.futureGoalCost) },
        { label: 'Your savings will grow to', value: inr(r.existingSavingsFutureValue) },
        { label: 'Shortfall', value: inr(r.shortfall) },
        { label: 'Monthly SIP needed', value: inr(r.requiredMonthlySip) },
        { label: 'Or lumpsum needed today', value: inr(r.requiredLumpsumToday) },
      ],
    };
  },
};

const CARD_CATEGORIES = [
  { key: 'groceries', label: 'Groceries', spend: 10_000, rate: 1 },
  { key: 'dining', label: 'Dining and food delivery', spend: 5_000, rate: 2 },
  { key: 'fuel', label: 'Fuel', spend: 4_000, rate: 0 },
  { key: 'online', label: 'Online shopping', spend: 8_000, rate: 2 },
  { key: 'other', label: 'Everything else', spend: 10_000, rate: 1 },
] as const;

const cardRewards: CalculatorConfig = {
  slug: 'credit-card-rewards',
  fields: [
    ...CARD_CATEGORIES.flatMap(c => [
      num(`${c.key}Spend`, `${c.label}: monthly spend (Rs)`, c.spend, 0, 100_000_000),
      num(`${c.key}Rate`, `${c.label}: points per Rs 100`, c.rate, 0, 100),
    ]),
    num('pointValue', 'Value of one point (Rs)', 0.25, 0, 100, { hint: 'Use the redemption value you actually get.' }),
    num('fee', 'Annual fee with GST (Rs)', 1_179, 0, 1_000_000),
    num('waiver', 'Yearly spend that waives the fee (Rs)', 200_000, 0, 1_000_000_000, {
      hint: 'Leave 0 if there is no waiver.',
    }),
    num('milestone', 'Yearly milestone benefits (Rs)', 0, 0, 10_000_000),
  ],
  compute(v) {
    const r = calculateCardRewards({
      categories: CARD_CATEGORIES.map(c => ({
        label: c.label,
        monthlySpend: v.num(`${c.key}Spend`),
        pointsPer100: v.num(`${c.key}Rate`),
      })),
      pointValueInr: v.num('pointValue'),
      annualFee: v.num('fee'),
      feeWaiverSpend: v.num('waiver'),
      annualMilestoneBonusInr: v.num('milestone'),
    });
    return {
      summary: [
        { label: 'Yearly spend', value: inr(r.totalAnnualSpend) },
        { label: 'Points earned', value: formatIndianNumber(r.totalAnnualPoints, 0) },
        { label: 'Value of points', value: inr(r.grossRewardValueInr) },
        { label: 'Annual fee paid', value: r.feeWaived ? 'Waived' : inr(r.effectiveAnnualFee) },
        { label: 'Net value', value: inr(r.netRewardValueInr) },
        { label: 'Net return on spend', value: pct(r.effectiveReturnPercent) },
      ],
      tables: [
        {
          caption: 'Value by category',
          columns: ['Category', 'Yearly spend', 'Points', 'Value', 'Return'],
          rows: r.breakdown.map(b => [
            b.label,
            inr(b.annualSpend),
            formatIndianNumber(b.annualPoints, 0),
            inr(b.annualValueInr),
            pct(b.effectiveReturnPercent),
          ]),
        },
      ],
    };
  },
};

export const CALCULATORS: readonly CalculatorConfig[] = [
  sip,
  stepUpSip,
  lumpsum,
  swp,
  cagr,
  xirr,
  fd,
  rd,
  ppf,
  epf,
  nps,
  ssy,
  loanConfig('home-loan-emi', { principal: 5_000_000, rate: 8.5, years: 20, maxYears: 30 }),
  loanConfig('car-loan-emi', { principal: 800_000, rate: 9, years: 5, maxYears: 8 }),
  loanConfig('personal-loan-emi', { principal: 500_000, rate: 12, years: 3, maxYears: 7 }),
  incomeTax,
  hra,
  gratuity,
  gst,
  inflationGoal,
  cardRewards,
];

export function getCalculator(slug: string): CalculatorConfig | undefined {
  return CALCULATORS.find(c => c.slug === slug);
}
