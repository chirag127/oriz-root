export type CardType = 'credit' | 'debit' | 'prepaid' | 'forex' | 'corporate';
export type CardStatus = 'active' | 'invite-only' | 'closed-to-new' | 'discontinued' | 'unknown';
export type CardConfidence = 'high' | 'medium' | 'low';
export type CardTier = 'entry' | 'mid' | 'premium' | 'super-premium' | null;
export type NetworkScheme = 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Diners' | 'Discover' | 'JCB' | 'UnionPay';
export type IssuerKind =
  | 'public-bank'
  | 'private-bank'
  | 'foreign-bank'
  | 'small-finance-bank'
  | 'payments-bank'
  | 'regional-rural-bank'
  | 'co-op-bank'
  | 'nbfc-card-company'
  | 'ppi-issuer'
  | 'fintech-cobrand';

export type PeriodUnit =
  | 'transaction'
  | 'day'
  | 'month'
  | 'statement-cycle'
  | 'calendar-quarter'
  | 'calendar-half-year'
  | 'calendar-year'
  | 'card-year'
  | 'lifetime'
  | 'one-time';

export interface Money {
  inr?: number | null;
  currency?: string;
  amount?: number | null;
}

export interface Period {
  per?: PeriodUnit;
  count?: number | null;
}

export interface CardSource {
  url: string;
  title?: string | null;
  page?: number | null;
  kind?:
    | 'product-page'
    | 'mitc'
    | 'kfs'
    | 'terms'
    | 'fee-schedule'
    | 'benefits-pdf'
    | 'network-page'
    | 'press-release'
    | 'rbi'
    | 'other';
  retrievedOn?: string | null;
}

export interface EarnRate {
  category?: string;
  merchants?: string[];
  mcc?: string[];
  units?: number | null;
  perSpendInr?: number | null;
  effectivePct?: number | null;
  cap?: {
    units?: number | null;
    period?: Period | null;
  } | null;
  notes?: string | null;
}

export interface LoungeAccess {
  visits?: number | null;
  unlimited?: boolean | null;
  period?: Period | null;
  program?: string | null;
  spendCondition?: string | null;
  guestVisits?: number | null;
  addOnShares?: boolean | null;
  source?: CardSource;
}

export interface CardFee {
  kind: string;
  label?: string | null;
  amount?: Money | null;
  pct?: number | null;
  min?: Money | null;
  max?: Money | null;
  slabs?: Array<{ fromInr: number; toInr?: number | null; feeInr: number }>;
  gstExtra?: boolean | null;
  frequency?: Period | null;
  waiver?: {
    condition: string;
    spendThresholdInr?: number | null;
    periodMonths?: number | null;
  } | null;
  source?: CardSource;
}

export interface CardBenefit {
  category: string;
  title: string;
  description?: string | null;
  quantity?: number | null;
  frequency?: Period | null;
  valueInr?: number | null;
  partners?: string[];
  spendCondition?: string | null;
  howToClaim?: string | null;
  providedBy?: 'issuer' | 'network' | 'cobrand-partner' | null;
  validFrom?: string | null;
  validTo?: string | null;
  source?: CardSource;
}

export type CompareValue = number | boolean | string | string[] | null;
export type CompareMap = Record<string, CompareValue>;

export interface CardRecord {
  schemaVersion: '1.1';
  id: string;
  meta: {
    status: CardStatus;
    lastVerified: string;
    verifiedBy?: 'research-agent' | 'verifier-agent' | 'human' | null;
    confidence: CardConfidence;
    sources: CardSource[];
    pendingChanges?: Array<{
      effectiveOn?: string;
      field?: string;
      summary?: string;
      source?: CardSource;
    }>;
    changelog?: Array<{
      date?: string;
      summary?: string;
      kind?: 'devaluation' | 'enhancement' | 'fee-change' | 'launch' | 'discontinuation' | 'correction';
    }>;
  };
  identity: {
    name: string;
    aliases?: string[];
    issuer: {
      id: string;
      name: string;
      kind?: IssuerKind;
      website?: string;
      issuedInPartnershipWith?: string | null;
    };
    coBrand?: {
      partner?: string;
      category?:
        | 'airline'
        | 'hotel'
        | 'fuel'
        | 'ecommerce'
        | 'travel'
        | 'telecom'
        | 'retail'
        | 'food'
        | 'fintech'
        | 'other';
    } | null;
    type: CardType;
    subtype?: string[];
    network?: Array<{ scheme?: NetworkScheme; variant?: string | null }>;
    tier?: CardTier;
    formFactor?: Array<'physical' | 'virtual' | 'metal' | 'wearable' | 'sticker'>;
    imageUrl?: string | null;
    launchedOn?: string | null;
    discontinuedOn?: string | null;
    replacedBy?: string | null;
    variantOf?: string | null;
  };
  features?: {
    contactless?: boolean | null;
    ncmc?: boolean | null;
    upiLinkable?: boolean | null;
    internationalUsage?: boolean | null;
    tokenization?: boolean | null;
    virtualCardInstant?: boolean | null;
    emiConversion?: boolean | null;
    balanceTransfer?: boolean | null;
    addOnCards?: {
      allowed?: boolean;
      max?: number | null;
      fee?: Money | null;
    } | null;
    cardControls?: string[];
  };
  eligibility?: {
    age?: {
      salariedMin?: number | null;
      salariedMax?: number | null;
      selfEmployedMin?: number | null;
      selfEmployedMax?: number | null;
      addOnMin?: number | null;
    };
    income?: {
      salariedPerYearInr?: number | null;
      selfEmployedPerYearInr?: number | null;
      itrRequired?: boolean | null;
    };
    minCreditScore?: number | null;
    residency?: string[];
    employment?: string[];
    relationshipRequired?: {
      accountType?: string;
      fixedDepositMinInr?: number | null;
      averageBalanceInr?: number | null;
      trv?: number | null;
    } | null;
    serviceableCities?: string[] | null;
    documents?: string[];
    notes?: string | null;
  };
  limits?: {
    creditLimitInr?: { min?: number | null; max?: number | null };
    cashLimitPctOfCredit?: number | null;
    interestFreeDays?: { min?: number | null; max?: number | null };
    minimumDuePct?: number | null;
    dailyAtmInr?: number | null;
    dailyPosInr?: number | null;
    dailyEcomInr?: number | null;
    dailyContactlessPerTxnInr?: number | null;
    loadMaxInr?: number | null;
    balanceMaxInr?: number | null;
    monthlyLoadMaxInr?: number | null;
    forexCurrencies?: string[] | null;
    validityYears?: number | null;
  };
  fees?: CardFee[];
  interest?: {
    monthlyPct?: number | null;
    annualPct?: number | null;
    cashAdvanceMonthlyPct?: number | null;
    emiAnnualPct?: { min?: number | null; max?: number | null };
    lateFeeOnlyOnUnpaidBalance?: boolean | null;
    notes?: string | null;
  } | null;
  rewards?: {
    program?: string | null;
    currency?: 'points' | 'cashback' | 'miles' | 'neucoins' | 'coins' | 'none' | null;
    baseRate?: EarnRate | null;
    accelerated?: EarnRate[];
    excludedCategories?: string[];
    milestones?: Array<{
      spendInr?: number;
      period?: Period | null;
      reward?: string;
      valueInr?: number | null;
    }>;
    welcome?: {
      reward?: string;
      valueInr?: number | null;
      condition?: string | null;
      withinDays?: number | null;
    } | null;
    redemption?: Array<{
      option?:
        | 'statement-credit'
        | 'catalogue'
        | 'voucher'
        | 'airmiles'
        | 'hotel-points'
        | 'flights-portal'
        | 'hotels-portal'
        | 'charity'
        | 'other';
      partner?: string | null;
      valuePerUnitInr?: number | null;
      transferRatio?: string | null;
      minUnits?: number | null;
      fee?: Money | null;
    }>;
    expiryMonths?: number | null;
    monthlyCap?: string | null;
  } | null;
  lounge?: {
    domestic?: LoungeAccess | null;
    international?: LoungeAccess | null;
    railway?: LoungeAccess | null;
  } | null;
  insurance?: Array<{
    type?: string;
    coverInr?: number | null;
    condition?: string | null;
    insurer?: string | null;
    source?: CardSource;
  }>;
  benefits?: CardBenefit[];
  terms?: Array<{
    topic: string;
    text: string;
    source?: CardSource;
  }>;
  documents?: {
    productPage?: string | null;
    applyUrl?: string | null;
    mitc?: string | null;
    kfs?: string | null;
    termsAndConditions?: string | null;
    feeSchedule?: string | null;
    benefitsGuide?: string | null;
    rewardsTerms?: string | null;
  };
  support?: {
    customerCarePhone?: string | null;
    blockCardPhone?: string | null;
    email?: string | null;
    grievanceOfficer?: string | null;
    appName?: string | null;
  };
  custom?: Array<{
    key: string;
    label: string;
    value: unknown;
    unit?: string | null;
    source?: CardSource;
  }>;
  editorial?: {
    summary?: string | null;
    bestFor?: string[];
    pros?: string[];
    cons?: string[];
    tags?: string[];
  };
  compare: CompareMap;
}

export interface AttributeDef {
  key: string;
  label: string;
  group: string;
  type: 'enum' | 'list' | 'string' | 'boolean' | 'number';
  unit: string | null;
  better: 'higher' | 'lower' | null;
  values: string[] | null;
  appliesTo: CardType[];
  filterable: boolean;
  from: string;
}

export interface AttributesCatalog {
  title: string;
  description: string;
  version: string;
  count: number;
  groups: Record<string, number>;
  attributes: AttributeDef[];
}

export interface IssuerSummary {
  id: string;
  name: string;
  kind: IssuerKind | null;
  website: string | null;
  totalCards: number;
  countsByType: Record<CardType, number>;
  verifiedCards: number;
}

export interface CardIndexItem {
  id: string;
  name: string;
  issuerId: string;
  issuerName: string;
  issuerKind: IssuerKind | null;
  type: CardType;
  tier: CardTier;
  networks: NetworkScheme[];
  coBrandPartner: string | null;
  status: CardStatus;
  confidence: CardConfidence;
  lastVerified: string;
  joiningFeeInr: number | null;
  annualFeeInr: number | null;
  annualWaivable: boolean;
  forexMarkupPct: number | null;
  rewardCurrency: string | null;
  loungeDomestic: boolean;
  loungeDomesticVisits: number | null;
  loungeInternational: boolean;
  loungeInternationalVisits: number | null;
  upiLinkable: boolean | null;
}

export interface CardCompareItem {
  id: string;
  name: string;
  issuerId: string;
  issuerName: string;
  type: CardType;
  confidence: CardConfidence;
  status: CardStatus;
  lastVerified: string;
  compare: CompareMap;
}
