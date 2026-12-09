import attributesCatalogJson from './schema/attributes.json' with { type: 'json' };
import type {
  AttributeDef,
  AttributesCatalog,
  CardFee,
  CardRecord,
  CompareMap,
  CompareValue,
  EarnRate,
  LoungeAccess,
  Period,
} from './types.ts';

export const ATTRIBUTES_CATALOG = attributesCatalogJson as AttributesCatalog;
export const ATTRIBUTES: readonly AttributeDef[] = ATTRIBUTES_CATALOG.attributes;
export const ATTRIBUTE_KEYS: readonly string[] = ATTRIBUTES.map(a => a.key);

// GST on card fees in India is 18% (SAC 9971, CGST/IGST rate notification).
const INDIA_GST_MULTIPLIER = 1.18;

const PERIOD_TO_PER_YEAR: Record<string, number> = {
  day: 365,
  month: 12,
  'statement-cycle': 12,
  'calendar-quarter': 4,
  'calendar-half-year': 2,
  'calendar-year': 1,
  'card-year': 1,
  'one-time': 0,
  lifetime: 0,
  transaction: 0,
};

const PERIOD_TO_PER_MONTH: Record<string, number> = {
  day: 30,
  month: 1,
  'statement-cycle': 1,
  'calendar-quarter': 1 / 3,
  'calendar-half-year': 1 / 6,
  'calendar-year': 1 / 12,
  'card-year': 1 / 12,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function periodPerYear(period?: Period | null): number | null {
  if (!period?.per) return null;
  const mult = PERIOD_TO_PER_YEAR[period.per];
  if (mult === undefined) return null;
  const count = period.count ?? 1;
  return count > 0 ? mult / count : mult;
}

function normalizeVisitsPerYear(access?: LoungeAccess | null): number | null {
  if (!access) return null;
  if (access.visits == null) return null;
  const mult = periodPerYear(access.period);
  if (mult === null) return access.visits;
  if (mult === 0) return access.visits;
  return round2(access.visits * mult);
}

function findFee(fees: CardFee[] | undefined, kind: string): CardFee | undefined {
  return fees?.find(f => f.kind === kind);
}

function feeWithGst(fee: CardFee | undefined): number | null {
  const inr = fee?.amount?.inr;
  if (inr == null) return null;
  if (inr === 0) return 0;
  return fee?.gstExtra === false ? round2(inr) : round2(inr * INDIA_GST_MULTIPLIER);
}

function findEarnRate(card: CardRecord, category: string): EarnRate | null {
  const rewards = card.rewards;
  if (!rewards) return null;
  if (category === 'all' && rewards.baseRate && (!rewards.baseRate.category || rewards.baseRate.category === 'all')) {
    return rewards.baseRate;
  }
  const accel = rewards.accelerated?.find(r => r.category === category);
  if (accel) return accel;
  if (rewards.baseRate?.category === category) return rewards.baseRate;
  return null;
}

function earnCapPerMonthInr(rate: EarnRate | null): number | null {
  if (!rate?.cap?.units) return null;
  const perMonth = rate.cap.period?.per ? (PERIOD_TO_PER_MONTH[rate.cap.period.per] ?? 1) : 1;
  const count = rate.cap.period?.count ?? 1;
  const monthlyUnits = (rate.cap.units * perMonth) / (count > 0 ? count : 1);
  if (rate.units && rate.perSpendInr && rate.units > 0) {
    return round2((monthlyUnits / rate.units) * rate.perSpendInr);
  }
  return round2(monthlyUnits);
}

function daysBetween(isoDate: string, refDate: Date): number | null {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return null;
  const diffMs = refDate.getTime() - parsed;
  return Math.max(0, Math.floor(diffMs / 86_400_000));
}

function yearsSince(isoDate: string | null | undefined, refDate: Date): number | null {
  if (!isoDate) return null;
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return null;
  const diffYears = (refDate.getTime() - parsed) / (365.25 * 86_400_000);
  return diffYears >= 0 ? round2(diffYears) : 0;
}

function normalizeValue(val: unknown): CompareValue {
  if (val === undefined || val === null) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'boolean' || typeof val === 'string') return val;
  if (Array.isArray(val)) return val.map(String);
  return null;
}

/**
 * Derives the flat 319-attribute `compare` map from a card's rich fields.
 * Every key in `src/cards/schema/attributes.json` is guaranteed to be present;
 * unknown or not-applicable values are `null`, never `undefined`.
 */
export function deriveCompare(
  card: Omit<CardRecord, 'compare'> & { compare?: CompareMap },
  referenceDate?: Date,
): CompareMap {
  const ref = referenceDate ?? new Date(`${card.meta.lastVerified || '2026-12-09'}T00:00:00Z`);
  const out: CompareMap = {};

  // Pre-seed every attribute key with null so nothing can ever be missing.
  for (const key of ATTRIBUTE_KEYS) {
    out[key] = null;
  }

  const {
    identity,
    meta,
    features,
    eligibility,
    limits,
    fees,
    interest,
    rewards,
    lounge,
    insurance,
    benefits,
    documents,
    support,
  } = card;

  // --- identity (28) ---
  const schemes = (identity.network ?? []).map(n => n.scheme).filter((s): s is NonNullable<typeof s> => Boolean(s));
  const variants = (identity.network ?? []).map(n => n.variant).filter((v): v is string => Boolean(v));
  const subtypes = new Set(identity.subtype ?? []);
  const forms = new Set(identity.formFactor ?? []);

  out['identity.type'] = identity.type ?? null;
  out['identity.issuerKind'] = identity.issuer.kind ?? null;
  out['identity.network'] = schemes.length > 0 ? schemes : null;
  out['identity.networkVariant'] = variants.length > 0 ? variants.join(', ') : null;
  out['identity.tier'] = identity.tier ?? null;
  out['identity.coBrandCategory'] = identity.coBrand?.category ?? null;
  out['identity.coBrandPartner'] = identity.coBrand?.partner ?? null;
  out['identity.fintechPartnered'] =
    identity.issuer.issuedInPartnershipWith !== undefined ? identity.issuer.issuedInPartnershipWith !== null : null;

  for (const sub of [
    'secured',
    'fd-backed',
    'lifetime-free',
    'student',
    'ncmc',
    'gift',
    'meal',
    'fuel',
    'travel',
    'business',
    'kids',
    'senior',
    'women',
    'nri',
    'rupay-upi',
  ]) {
    out[`identity.subtype.${sub}`] = identity.subtype ? subtypes.has(sub) : null;
  }
  for (const form of ['physical', 'virtual', 'metal', 'wearable']) {
    out[`identity.form.${form}`] =
      identity.formFactor && identity.formFactor.length > 0 ? forms.has(form as never) : null;
  }
  out['identity.yearsSinceLaunch'] = yearsSince(identity.launchedOn, ref);

  // --- meta (5) ---
  out['meta.status'] = meta.status ?? null;
  out['meta.confidence'] = meta.confidence ?? null;
  out['meta.daysSinceVerified'] = daysBetween(meta.lastVerified, ref);
  out['meta.pendingChangeCount'] = meta.pendingChanges ? meta.pendingChanges.length : 0;
  out['meta.devaluationCount'] = meta.changelog ? meta.changelog.filter(c => c.kind === 'devaluation').length : 0;

  // --- features (13) ---
  const controls = new Set((features?.cardControls ?? []).map(c => c.toLowerCase()));
  out['features.contactless'] = features?.contactless ?? null;
  out['features.ncmc'] = features?.ncmc ?? null;
  out['features.upiLinkable'] = features?.upiLinkable ?? null;
  out['features.internationalUsage'] = features?.internationalUsage ?? null;
  out['features.tokenization'] = features?.tokenization ?? null;
  out['features.virtualCardInstant'] = features?.virtualCardInstant ?? null;
  out['features.emiConversion'] = features?.emiConversion ?? null;
  out['features.balanceTransfer'] = features?.balanceTransfer ?? null;
  out['features.addOnAllowed'] = features?.addOnCards ? Boolean(features.addOnCards.allowed) : null;
  out['features.cardControlsOnline'] = controls.size > 0 ? controls.has('online') || controls.has('ecom') : null;
  out['features.cardControlsInternational'] = controls.size > 0 ? controls.has('international') : null;
  out['features.cardControlsLimits'] =
    controls.size > 0 ? controls.has('limits') || controls.has('spend-limits') : null;
  out['features.addOnMax'] = features?.addOnCards?.max ?? null;

  // --- eligibility (23) ---
  const resSet = new Set(eligibility?.residency ?? []);
  const empSet = new Set(eligibility?.employment ?? []);
  out['eligibility.ageMinSalaried'] = eligibility?.age?.salariedMin ?? null;
  out['eligibility.ageMaxSalaried'] = eligibility?.age?.salariedMax ?? null;
  out['eligibility.ageMinSelfEmployed'] = eligibility?.age?.selfEmployedMin ?? null;
  out['eligibility.ageMaxSelfEmployed'] = eligibility?.age?.selfEmployedMax ?? null;
  out['eligibility.incomeSalariedInr'] = eligibility?.income?.salariedPerYearInr ?? null;
  out['eligibility.incomeSelfEmployedInr'] = eligibility?.income?.selfEmployedPerYearInr ?? null;
  out['eligibility.minCreditScore'] = eligibility?.minCreditScore ?? null;
  out['eligibility.fdMinInr'] = eligibility?.relationshipRequired?.fixedDepositMinInr ?? null;
  out['eligibility.averageBalanceInr'] = eligibility?.relationshipRequired?.averageBalanceInr ?? null;
  out['eligibility.trvInr'] = eligibility?.relationshipRequired?.trv ?? null;
  for (const r of ['resident', 'nri', 'oci', 'foreign-national']) {
    out[`eligibility.residency.${r}`] =
      eligibility?.residency && eligibility.residency.length > 0 ? resSet.has(r) : null;
  }
  for (const e of ['salaried', 'self-employed', 'student', 'homemaker', 'retired', 'business']) {
    out[`eligibility.employment.${e}`] =
      eligibility?.employment && eligibility.employment.length > 0 ? empSet.has(e) : null;
  }
  out['eligibility.itrRequired'] = eligibility?.income?.itrRequired ?? null;
  out['eligibility.relationshipRequired'] =
    eligibility?.relationshipRequired !== undefined ? eligibility.relationshipRequired !== null : null;
  out['eligibility.cityRestricted'] =
    eligibility?.serviceableCities !== undefined ? eligibility.serviceableCities !== null : null;

  // --- limits (15) ---
  out['limits.creditLimitMinInr'] = limits?.creditLimitInr?.min ?? null;
  out['limits.creditLimitMaxInr'] = limits?.creditLimitInr?.max ?? null;
  out['limits.cashLimitPct'] = limits?.cashLimitPctOfCredit ?? null;
  out['limits.interestFreeDaysMax'] = limits?.interestFreeDays?.max ?? null;
  out['limits.interestFreeDaysMin'] = limits?.interestFreeDays?.min ?? null;
  out['limits.minimumDuePct'] = limits?.minimumDuePct ?? null;
  out['limits.dailyAtmInr'] = limits?.dailyAtmInr ?? null;
  out['limits.dailyPosInr'] = limits?.dailyPosInr ?? null;
  out['limits.dailyEcomInr'] = limits?.dailyEcomInr ?? null;
  out['limits.contactlessPerTxnInr'] = limits?.dailyContactlessPerTxnInr ?? null;
  out['limits.loadMaxInr'] = limits?.loadMaxInr ?? null;
  out['limits.balanceMaxInr'] = limits?.balanceMaxInr ?? null;
  out['limits.monthlyLoadMaxInr'] = limits?.monthlyLoadMaxInr ?? null;
  out['limits.forexCurrencyCount'] = limits?.forexCurrencies ? limits.forexCurrencies.length : null;
  out['limits.validityYears'] = limits?.validityYears ?? null;

  // --- fees (50) ---
  const feeKindsWithWaiver = ['joining', 'annual', 'renewal', 'add-on'];
  const feeKindsWithPct = [
    'cash-advance',
    'forex-markup',
    'dcc-markup',
    'fuel-transaction',
    'rent-transaction',
    'education-transaction',
    'wallet-load',
    'utility-transaction',
    'gaming-transaction',
    'emi-processing',
    'emi-foreclosure',
    'balance-transfer',
  ];
  const allFeeKinds = [
    'joining',
    'annual',
    'renewal',
    'add-on',
    'replacement',
    'late-payment',
    'over-limit',
    'cash-advance',
    'forex-markup',
    'dcc-markup',
    'fuel-transaction',
    'rent-transaction',
    'education-transaction',
    'wallet-load',
    'utility-transaction',
    'gaming-transaction',
    'atm-domestic',
    'atm-international',
    'balance-enquiry',
    'pin-regeneration',
    'reload',
    'inactivity',
    'closure',
    'duplicate-statement',
    'payment-return',
    'emi-processing',
    'emi-foreclosure',
    'balance-transfer',
    'reward-redemption',
    'issuance',
    'sms-alerts',
  ];

  for (const kind of allFeeKinds) {
    const fee = findFee(fees, kind);
    out[`fees.${kind}.inr`] = fee?.amount?.inr ?? null;
    if (feeKindsWithWaiver.includes(kind)) {
      out[`fees.${kind}.waivable`] = fee ? fee.waiver != null : null;
    }
    if (feeKindsWithPct.includes(kind)) {
      out[`fees.${kind}.pct`] = fee?.pct ?? null;
    }
  }
  const annualFee = findFee(fees, 'annual');
  const joiningFee = findFee(fees, 'joining');
  out['fees.annual.waiverSpendInr'] = annualFee?.waiver?.spendThresholdInr ?? null;
  out['fees.firstYearCostInr'] = feeWithGst(joiningFee);
  out['fees.yearlyCostInr'] = feeWithGst(annualFee ?? findFee(fees, 'renewal'));

  // --- interest (6) ---
  out['interest.monthlyPct'] = interest?.monthlyPct ?? null;
  out['interest.annualPct'] = interest?.annualPct ?? null;
  out['interest.cashAdvanceMonthlyPct'] = interest?.cashAdvanceMonthlyPct ?? null;
  out['interest.emiAnnualPctMin'] = interest?.emiAnnualPct?.min ?? null;
  out['interest.emiAnnualPctMax'] = interest?.emiAnnualPct?.max ?? null;
  out['interest.lateFeeOnlyOnUnpaid'] = interest?.lateFeeOnlyOnUnpaidBalance ?? null;

  // --- rewards (92) ---
  out['rewards.currency'] = rewards?.currency ?? null;
  const excludedSet = new Set((rewards?.excludedCategories ?? []).map(c => c.toLowerCase()));
  const rewardCategories = [
    'all',
    'online',
    'offline',
    'dining',
    'groceries',
    'food-delivery',
    'travel',
    'flights',
    'hotels',
    'fuel',
    'utilities',
    'rent',
    'education',
    'insurance',
    'wallet',
    'government',
    'movies',
    'entertainment',
    'ecommerce-partner',
    'international',
    'upi',
    'emi',
    'jewellery',
    'transit',
    'pharmacy',
    'telecom',
  ];
  for (const cat of rewardCategories) {
    const rate = findEarnRate(card as CardRecord, cat);
    out[`rewards.${cat}.effectivePct`] = rate?.effectivePct ?? null;
    out[`rewards.${cat}.capPerMonthInr`] = earnCapPerMonthInr(rate);
    out[`rewards.${cat}.excluded`] =
      rewards?.excludedCategories && rewards.excludedCategories.length > 0 ? excludedSet.has(cat) : null;
  }

  const redemptionOptions = [
    'statement-credit',
    'catalogue',
    'voucher',
    'airmiles',
    'hotel-points',
    'flights-portal',
    'hotels-portal',
    'charity',
  ] as const;
  for (const opt of redemptionOptions) {
    const matches = (rewards?.redemption ?? []).filter(r => r.option === opt && r.valuePerUnitInr != null);
    out[`rewards.redeem.${opt}.valueInr`] =
      matches.length > 0 ? Math.max(...matches.map(m => m.valuePerUnitInr as number)) : null;
  }
  const transferPartners = (rewards?.redemption ?? []).filter(
    r => r.option === 'airmiles' || r.option === 'hotel-points',
  );
  out['rewards.redeem.transferPartnerCount'] =
    rewards?.redemption && rewards.redemption.length > 0 ? transferPartners.length : null;
  out['rewards.welcomeValueInr'] = rewards?.welcome?.valueInr ?? null;
  if (rewards?.milestones && rewards.milestones.length > 0) {
    const milestoneVals = rewards.milestones
      .filter(m => m.valueInr != null)
      .map(m => (m.valueInr as number) * (periodPerYear(m.period) ?? 1));
    out['rewards.milestoneValuePerYearInr'] =
      milestoneVals.length > 0 ? round2(milestoneVals.reduce((a, b) => a + b, 0)) : null;
  }
  out['rewards.expiryMonths'] = rewards?.expiryMonths ?? null;
  out['rewards.neverExpire'] =
    rewards?.currency && rewards.currency !== 'none' ? (rewards.expiryMonths === null ? null : false) : null;

  // --- lounge (15) ---
  for (const kind of ['domestic', 'international', 'railway'] as const) {
    const access = lounge?.[kind] ?? null;
    out[`lounge.${kind}.visitsPerYear`] = normalizeVisitsPerYear(access);
    out[`lounge.${kind}.unlimited`] = access?.unlimited ?? null;
    out[`lounge.${kind}.spendLinked`] = access ? access.spendCondition != null : null;
    out[`lounge.${kind}.guestVisits`] = access?.guestVisits ?? null;
    out[`lounge.${kind}.program`] = access?.program ?? null;
  }

  // --- insurance (9) ---
  for (const insType of [
    'personal-accident',
    'air-accident',
    'card-liability',
    'purchase-protection',
    'lost-baggage',
    'travel-delay',
    'credit-shield',
    'medical-emergency-abroad',
    'fire-burglary',
  ]) {
    const found = (insurance ?? []).find(i => i.type === insType);
    out[`insurance.${insType}.coverInr`] = found?.coverInr ?? null;
  }

  // --- benefits (51) ---
  const benefitCategories = [
    'lounge',
    'travel',
    'dining',
    'movies',
    'ott',
    'fuel',
    'golf',
    'health-checkup',
    'fitness',
    'spa-wellness',
    'shopping',
    'voucher',
    'cashback',
    'concierge',
    'insurance',
    'emi',
    'forex',
    'railway',
    'food-delivery',
    'grocery',
    'telecom',
    'education',
    'membership',
    'merchant-offers',
  ];
  const benefitList = benefits ?? [];
  let totalBenefitValue = 0;
  let hasAnyBenefitValue = false;
  for (const cat of benefitCategories) {
    const items = benefitList.filter(b => b.category === cat);
    out[`benefits.${cat}.present`] = benefitList.length > 0 ? items.length > 0 : null;
    const valued = items.filter(b => b.valueInr != null);
    if (valued.length > 0) {
      const sum = round2(
        valued.reduce((acc, b) => {
          const mult = periodPerYear(b.frequency) ?? 1;
          const qty = b.quantity ?? 1;
          return acc + (b.valueInr as number) * qty * (mult || 1);
        }, 0),
      );
      out[`benefits.${cat}.valuePerYearInr`] = sum;
      totalBenefitValue += sum;
      hasAnyBenefitValue = true;
    }
  }
  out['benefits.count'] = benefitList.length;
  const withProvider = benefitList.filter(b => b.providedBy != null);
  out['benefits.networkProvidedShare'] =
    withProvider.length > 0
      ? round2(withProvider.filter(b => b.providedBy === 'network').length / withProvider.length)
      : null;
  out['benefits.totalValuePerYearInr'] = hasAnyBenefitValue ? round2(totalBenefitValue) : null;

  // --- documents (8) ---
  out['documents.productPage'] = documents ? documents.productPage != null : null;
  out['documents.applyUrl'] = documents ? documents.applyUrl != null : null;
  out['documents.mitc'] = documents ? documents.mitc != null : null;
  out['documents.kfs'] = documents ? documents.kfs != null : null;
  out['documents.termsAndConditions'] = documents ? documents.termsAndConditions != null : null;
  out['documents.feeSchedule'] = documents ? documents.feeSchedule != null : null;
  out['documents.benefitsGuide'] = documents ? documents.benefitsGuide != null : null;
  out['documents.rewardsTerms'] = documents ? documents.rewardsTerms != null : null;

  // --- support (1) ---
  out['support.hasApp'] = support ? support.appName != null : null;

  // --- value (3): net yearly value for light (10k/mo), medium (30k/mo), heavy (1L/mo) ---
  const basePct = out['rewards.all.effectivePct'];
  const yearlyCost = out['fees.yearlyCostInr'];
  if (
    (identity.type === 'credit' || identity.type === 'corporate') &&
    typeof basePct === 'number' &&
    typeof yearlyCost === 'number'
  ) {
    const benefitAddon =
      typeof out['benefits.totalValuePerYearInr'] === 'number' ? out['benefits.totalValuePerYearInr'] : 0;
    const waiverSpend =
      typeof out['fees.annual.waiverSpendInr'] === 'number' ? out['fees.annual.waiverSpendInr'] : null;
    for (const [key, monthlyInr] of [
      ['value.light-10k.netPerYearInr', 10_000],
      ['value.medium-30k.netPerYearInr', 30_000],
      ['value.heavy-1L.netPerYearInr', 100_000],
    ] as const) {
      const annualSpend = monthlyInr * 12;
      const effectiveFee = waiverSpend != null && annualSpend >= waiverSpend ? 0 : yearlyCost;
      out[key] = round2((annualSpend * basePct) / 100 + benefitAddon - effectiveFee);
    }
  }

  // Final normalization pass so every key is clean CompareValue.
  for (const key of ATTRIBUTE_KEYS) {
    out[key] = normalizeValue(out[key]);
  }
  return out;
}
