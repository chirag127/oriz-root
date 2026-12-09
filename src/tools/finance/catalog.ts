// Metadata for the India finance calculators (src/pages/tools/finance/[tool]/).
// Statutory rates live in ./rules.ts with their official source; this file only links to them.
import { INDIA_FINANCE_RULES, type RateSource } from './rules';

export type FinanceCategory = 'investments' | 'savings' | 'loans' | 'tax' | 'other';

export interface FinanceToolMeta {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly href: string;
  readonly category: FinanceCategory;
  readonly keywords: readonly string[];
  /** Plain-language formula shown on the page. */
  readonly formula: readonly string[];
  /** Official sources for any statutory rate the tool uses. Empty for pure maths. */
  readonly sources: readonly RateSource[];
}

export const FINANCE_CATEGORY_LABELS: Readonly<Record<FinanceCategory, string>> = {
  investments: 'Investments and returns',
  savings: 'Savings schemes and deposits',
  loans: 'Loans',
  tax: 'Tax, salary and GST',
  other: 'Cards and planning',
};

const R = INDIA_FINANCE_RULES;
const INCOME_TAX_PIB: RateSource = {
  label: 'PIB: Union Budget 2026-27 highlights (PRID 2221458), Income-tax Act, 2025 from 1 April 2026',
  url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2221458',
  checkedOn: '2026-12-09',
  validFrom: '2026-04-01',
  validTo: '2027-03-31',
};

function tool(
  slug: string,
  name: string,
  description: string,
  category: FinanceCategory,
  keywords: readonly string[],
  formula: readonly string[],
  sources: readonly RateSource[] = [],
): FinanceToolMeta {
  return { slug, name, description, href: `/tools/finance/${slug}/`, category, keywords, formula, sources };
}

const EMI_FORMULA = [
  'EMI = P x r x (1 + r)^n / ((1 + r)^n - 1), where r is the yearly rate / 12 / 100 and n is the number of months.',
  'Each month, interest = balance x r and principal = EMI - interest.',
  'A part prepayment either keeps the EMI and shortens the loan, or keeps the end date and lowers the EMI.',
];

export const FINANCE_TOOLS: readonly FinanceToolMeta[] = [
  tool(
    'sip',
    'SIP calculator',
    'Future value of a monthly SIP, with the value in today’s money after inflation.',
    'investments',
    ['sip', 'mutual fund', 'monthly investment', 'returns'],
    [
      'FV = P x ((1 + i)^n - 1) / i x (1 + i), with i = yearly return / 12 / 100 and n months (paid at the start of each month).',
      'Value in today’s money = FV / (1 + inflation)^years.',
    ],
  ),
  tool(
    'step-up-sip',
    'Step-up SIP calculator',
    'SIP that grows by a fixed percentage every year.',
    'investments',
    ['step-up sip', 'top-up sip', 'sip increase'],
    [
      'The monthly amount rises by the step-up % at the start of each new year.',
      'Each month: balance = (balance + SIP) x (1 + i).',
    ],
  ),
  tool(
    'lumpsum',
    'Lumpsum calculator',
    'Growth of a one-time investment at a fixed yearly return.',
    'investments',
    ['lumpsum', 'one time investment', 'compound interest'],
    ['FV = P x (1 + r)^t.'],
  ),
  tool(
    'swp',
    'SWP calculator',
    'How long a corpus lasts with a fixed monthly withdrawal.',
    'investments',
    ['swp', 'systematic withdrawal', 'retirement income'],
    ['Each month: balance = balance x (1 + i) - withdrawal, until the balance runs out or the period ends.'],
  ),
  tool(
    'cagr',
    'CAGR calculator',
    'Compound annual growth rate between two values.',
    'investments',
    ['cagr', 'annual growth', 'returns'],
    ['CAGR = (final value / start value)^(1 / years) - 1.'],
  ),
  tool(
    'xirr',
    'XIRR calculator',
    'Annual return for cash flows on different dates, same method as Excel XIRR.',
    'investments',
    ['xirr', 'irr', 'portfolio return', 'sip return'],
    [
      'Finds x so that the sum of CF / (1 + x)^(days from first date / 365) is 0.',
      'Uses Newton-Raphson, then bisection between -99.99% and 1000% if needed.',
    ],
  ),
  tool(
    'fd',
    'Fixed deposit (FD) calculator',
    'Maturity value of a bank FD with quarterly compounding.',
    'savings',
    ['fd', 'fixed deposit', 'bank deposit'],
    ['A = P x (1 + r/m)^(m x t), with m = 4 for quarterly compounding used by most Indian banks.'],
  ),
  tool(
    'rd',
    'Recurring deposit (RD) calculator',
    'Maturity value of a monthly RD with quarterly compounding.',
    'savings',
    ['rd', 'recurring deposit', 'post office rd'],
    ['Maturity = sum over each instalment k of P x (1 + r/4)^((n - k + 1) / 3), for n monthly instalments.'],
    [R.smallSavings.postOfficeRd5Year.source],
  ),
  tool(
    'ppf',
    'PPF calculator',
    'Public Provident Fund maturity with yearly compounding at the current rate.',
    'savings',
    ['ppf', 'public provident fund', '80c'],
    [
      'Assumes the yearly deposit is made by 5 April, so it earns interest for the whole year.',
      'Each year: interest = (balance + deposit) x rate, credited at year end.',
    ],
    [R.smallSavings.ppf.source],
  ),
  tool(
    'epf',
    'EPF calculator',
    'Employees’ Provident Fund corpus at retirement, with the EPS share removed.',
    'savings',
    ['epf', 'provident fund', 'pf', 'retirement'],
    [
      'Employee pays the chosen % of basic + DA. Employer pays 12%, of which 8.33% goes to EPS (capped at Rs 1,250 a month on the Rs 15,000 wage ceiling).',
      'Interest is worked out monthly on the running balance and credited at year end.',
    ],
    [R.epf.source],
  ),
  tool(
    'nps',
    'NPS calculator',
    'National Pension System corpus, lump sum and estimated pension.',
    'savings',
    ['nps', 'national pension system', 'pension', 'annuity'],
    [
      'Corpus uses the SIP formula on your monthly contribution.',
      'At exit, the annuity share buys a pension: monthly pension = annuity corpus x annuity rate / 12.',
    ],
  ),
  tool(
    'ssy',
    'Sukanya Samriddhi (SSY) calculator',
    'Maturity of a Sukanya Samriddhi account: 15 years of deposits, maturity at 21 years.',
    'savings',
    ['ssy', 'sukanya samriddhi', 'girl child'],
    ['Deposits for 15 years; the account matures 21 years after opening.', 'Interest compounds yearly.'],
    [R.smallSavings.ssy.source],
  ),
  tool(
    'home-loan-emi',
    'Home loan EMI calculator',
    'Home loan EMI, total interest and the effect of a part prepayment.',
    'loans',
    ['home loan', 'emi', 'housing loan', 'prepayment'],
    EMI_FORMULA,
  ),
  tool(
    'car-loan-emi',
    'Car loan EMI calculator',
    'Car loan EMI, total interest and the effect of a part prepayment.',
    'loans',
    ['car loan', 'emi', 'auto loan', 'prepayment'],
    EMI_FORMULA,
  ),
  tool(
    'personal-loan-emi',
    'Personal loan EMI calculator',
    'Personal loan EMI, total interest and the effect of a part prepayment.',
    'loans',
    ['personal loan', 'emi', 'prepayment'],
    EMI_FORMULA,
  ),
  tool(
    'income-tax',
    'Income tax calculator, TY 2026-27',
    'Compare tax under the new and old regimes for tax year 2026-27.',
    'tax',
    ['income tax', 'new regime', 'old regime', 'tax slab', '2026-27'],
    [
      'Taxable income = gross income - standard deduction - deductions (old regime only), rounded to the nearest Rs 10.',
      'Tax = slab tax - rebate (with marginal relief above Rs 12 lakh in the new regime) + surcharge (with marginal relief) + 4% cess.',
    ],
    [R.incomeTax.source, INCOME_TAX_PIB],
  ),
  tool(
    'hra',
    'HRA exemption calculator',
    'Exempt and taxable house rent allowance under the old regime.',
    'tax',
    ['hra', 'house rent allowance', 'rent', 'old regime'],
    [
      'Exempt HRA is the smallest of: HRA received; rent paid - 10% of salary; 50% of salary in a metro or 40% elsewhere.',
      'Salary here means basic + DA.',
    ],
    [R.hra.source],
  ),
  tool(
    'gratuity',
    'Gratuity calculator',
    'Gratuity amount and its tax-free part.',
    'tax',
    ['gratuity', 'retirement', 'resignation'],
    [
      'Covered by the Gratuity Act: last basic + DA x 15 / 26 x years (more than 6 months rounds up).',
      'Not covered: average basic + DA of the last 10 months x 15 / 30 x completed years.',
    ],
    [R.gratuity.source],
  ),
  tool(
    'gst',
    'GST calculator',
    'Add or remove GST and split it into CGST, SGST or IGST.',
    'tax',
    ['gst', 'cgst', 'sgst', 'igst', 'goods and services tax'],
    [
      'Add GST: total = amount x (1 + rate).',
      'Remove GST: base = total / (1 + rate).',
      'Within a state CGST = SGST = half; between states IGST = full.',
    ],
    [R.gst.source],
  ),
  tool(
    'inflation-goal',
    'Inflation-adjusted goal planner',
    'Future cost of a goal and the monthly SIP or lumpsum needed today.',
    'other',
    ['goal planner', 'inflation', 'future value', 'education', 'retirement'],
    [
      'Future cost = cost today x (1 + inflation)^years.',
      'Shortfall = future cost - existing savings grown at the expected return.',
      'Monthly SIP = shortfall / (((1 + i)^n - 1) / i x (1 + i)).',
    ],
  ),
  tool(
    'credit-card-rewards',
    'Credit card reward value calculator',
    'Yearly rupee value of card rewards after the annual fee.',
    'other',
    ['credit card', 'reward points', 'cashback', 'annual fee'],
    [
      'Points = yearly spend / 100 x points per Rs 100, per category.',
      'Net value = points x value per point + milestone benefits - annual fee (zero if the spend waives it).',
    ],
  ),
];

export function getFinanceTool(slug: string): FinanceToolMeta | undefined {
  return FINANCE_TOOLS.find(t => t.slug === slug);
}
