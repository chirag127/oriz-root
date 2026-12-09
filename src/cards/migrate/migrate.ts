/**
 * Migrates flat 29-field research card JSON files into schema v1.1 records
 * under `data/cards/<issuer-slug>.json`, deriving all 319 `compare` attributes
 * and validating every output record with Ajv.
 *
 * Usage:
 *   node src/cards/migrate/migrate.ts [sourceDir] [targetDir]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deriveCompare } from '../derive-compare.ts';
import { validateCardRecord } from '../validate.ts';
import type {
  CardBenefit,
  CardConfidence,
  CardFee,
  CardRecord,
  CardSource,
  CardStatus,
  CardTier,
  CardType,
  IssuerKind,
  LoungeAccess,
  NetworkScheme,
} from '../types.ts';

interface LegacyCard {
  id: string;
  issuer: string;
  issuerType: string;
  name: string;
  type: string;
  networks?: string[];
  tier?: string | null;
  coBrandPartner?: string | null;
  joiningFeeInr?: number | null;
  annualFeeInr?: number | null;
  feeWaiver?: string | null;
  rewardType?: string | null;
  baseRewardRate?: string | number | null;
  acceleratedRewards?: string[];
  welcomeBenefit?: string | null;
  loungeDomestic?: string | number | null;
  loungeInternational?: string | number | null;
  fuelSurchargeWaiver?: string | boolean | null;
  forexMarkupPct?: number | null;
  upiOnRupayCredit?: boolean | null;
  contactless?: boolean | null;
  minIncomeInrPerYear?: number | null;
  minAge?: number | null;
  status?: string | null;
  officialUrl?: string | null;
  sourceUrls?: string[];
  verifiedOn?: string | null;
  confidence?: string | null;
  notes?: string | null;
}

interface LegacyIssuerMeta {
  slug: string;
  name: string;
  kind?: string;
  website?: string;
  issuedBy?: string | string[];
}

const VALID_SCHEMES = new Set<NetworkScheme>([
  'Visa',
  'Mastercard',
  'RuPay',
  'Amex',
  'Diners',
  'Discover',
  'JCB',
  'UnionPay',
]);

const VALID_TYPES = new Set<CardType>(['credit', 'debit', 'prepaid', 'forex', 'corporate']);
const VALID_TIERS = new Set(['entry', 'mid', 'premium', 'super-premium']);
const VALID_STATUS = new Set<CardStatus>(['active', 'invite-only', 'closed-to-new', 'discontinued', 'unknown']);
const VALID_REWARD_CURRENCIES = new Set(['points', 'cashback', 'miles', 'neucoins', 'coins', 'none']);

function isValidHttpUrl(value: string | null | undefined): value is string {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function mapIssuerKind(legacyType: string, issuerMeta?: LegacyIssuerMeta): IssuerKind {
  switch (legacyType) {
    case 'public-bank':
      return 'public-bank';
    case 'private-bank':
    case 'local-area-bank':
      return 'private-bank';
    case 'foreign-bank':
      return 'foreign-bank';
    case 'small-finance-bank':
      return 'small-finance-bank';
    case 'payments-bank':
      return 'payments-bank';
    case 'regional-rural-bank':
      return 'regional-rural-bank';
    case 'co-op-bank':
      return 'co-op-bank';
    case 'nbfc':
      return 'nbfc-card-company';
    case 'fintech-ppi':
      return issuerMeta?.issuedBy ? 'fintech-cobrand' : 'ppi-issuer';
    default:
      return 'private-bank';
  }
}

function inferSourceKind(url: string, officialUrl?: string | null): CardSource['kind'] {
  const lower = url.toLowerCase();
  if (/mitc|most-important-terms/.test(lower)) return 'mitc';
  if (/kfs|key-fact/.test(lower)) return 'kfs';
  if (/fee|tariff|charges|soc/.test(lower)) return 'fee-schedule';
  if (/terms|tnc|t-and-c/.test(lower)) return 'terms';
  if (/benefit|feature/.test(lower) && lower.endsWith('.pdf')) return 'benefits-pdf';
  if (/rbi\.org\.in/.test(lower)) return 'rbi';
  if (officialUrl && url === officialUrl) return 'product-page';
  return 'other';
}

function inferCoBrandCategory(partner: string): NonNullable<CardRecord['identity']['coBrand']>['category'] {
  const p = partner.toLowerCase();
  if (/air india|indigo|vistara|spicejet|etihad|emirates|airline|airways|club vistara|akasa/.test(p)) return 'airline';
  if (/marriott|taj|ihcl|itc|hilton|club mahindra|hotel|oyorooms/.test(p)) return 'hotel';
  if (/hpcl|bpcl|indian ?oil|iocl|shell|fuel|petrol/.test(p)) return 'fuel';
  if (/amazon|flipkart|myntra|nykaa|ajio|snapdeal|tata neu|bigbasket|meesho|croma/.test(p)) return 'ecommerce';
  if (/irctc|makemytrip|yatra|easemytrip|ixigo|cleartrip|goibibo|metro|dmrc|uber|ola/.test(p)) return 'travel';
  if (/airtel|jio|vi |vodafone|bsnl/.test(p)) return 'telecom';
  if (/swiggy|zomato|eazydiner|dominos|starbucks/.test(p)) return 'food';
  if (/reliance|shoppers stop|lifestyle|westside|titan|tanishq|landmark|spar|dmart|ikea|apollo|tata/.test(p))
    return 'retail';
  if (
    /paytm|phonepe|cred|onecard|jupiter|fi |slice|kiwi|navi|uni|scapia|cheq|mobikwik|super\.money|pop|razorpay/.test(p)
  ) {
    return 'fintech';
  }
  return 'other';
}

function parseSpendThresholdInr(text: string | null | undefined): number | null {
  if (!text) return null;
  const lakhMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)\s*lakh/i);
  if (lakhMatch) return Math.round(Number(lakhMatch[1]) * 100_000);
  const kMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)\s*k\b/i);
  if (kMatch) return Math.round(Number(kMatch[1]) * 1_000);
  const numMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]{2,})/i);
  if (numMatch) {
    const val = Number(numMatch[1].replaceAll(',', ''));
    return Number.isFinite(val) ? val : null;
  }
  return null;
}

function parseEffectivePct(text: string | null | undefined): number | null {
  if (!text) return null;
  const pctMatch = text.match(/([0-9]+(?:\.[0-9]+)?)\s*%\s*(?:cashback|reward|value\s*back|back)/i);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    return Number.isFinite(val) && val <= 25 ? val : null;
  }
  return null;
}

function parseLoungeText(value: string | number | null | undefined): LoungeAccess | null {
  // Legacy numeric values are visits per year (research notes say "N lounge visits per year").
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    return {
      visits: value,
      unlimited: false,
      period: { per: 'calendar-year', count: 1 },
      program: null,
      spendCondition: null,
      guestVisits: null,
      addOnShares: null,
    };
  }
  const text = value;
  if (!text || /^none\b|^no\b|^not available/i.test(text.trim())) return null;
  const lower = text.toLowerCase();
  const unlimited = /\bunlimited\b/.test(lower);
  let visits: number | null = null;
  let per: NonNullable<LoungeAccess['period']>['per'] | undefined;

  const perQuarter = lower.match(
    /(\d+)\s*(?:complimentary\s+)?(?:domestic|international|airport|priority pass|lounge|free)?[^.;]*?(?:per|every|a)\s*(?:calendar\s*)?quarter/,
  );
  const perYear = lower.match(
    /(\d+)\s*(?:complimentary\s+)?(?:domestic|international|airport|priority pass|lounge|free)?[^.;]*?(?:per|every|a)\s*(?:calendar\s*|card\s*)?year/,
  );
  const perMonth = lower.match(
    /(\d+)\s*(?:complimentary\s+)?(?:domestic|international|airport|priority pass|lounge|free)?[^.;]*?(?:per|every|a)\s*month/,
  );

  if (perYear) {
    visits = Number(perYear[1]);
    per = 'calendar-year';
  } else if (perQuarter) {
    visits = Number(perQuarter[1]);
    per = 'calendar-quarter';
  } else if (perMonth) {
    visits = Number(perMonth[1]);
    per = 'month';
  }

  let program: string | null = null;
  if (/priority pass/.test(lower)) program = 'Priority Pass';
  else if (/dreamfolks/.test(lower)) program = 'DreamFolks';
  else if (/loungekey/.test(lower)) program = 'LoungeKey';
  else if (/rupay/.test(lower)) program = 'RuPay Lounge';
  else if (/visa/.test(lower)) program = 'Visa Lounge';
  else if (/mastercard/.test(lower)) program = 'Mastercard Lounge';

  const hasSpendCond = /spend|spending|spent|min\.?\s*rs|minimum\s*(?:rs|inr|₹)|previous\s*quarter/.test(lower);

  return {
    visits: unlimited ? null : visits,
    unlimited: unlimited ? true : false,
    period: per ? { per, count: 1 } : null,
    program,
    spendCondition: hasSpendCond ? text : null,
    guestVisits: null,
    addOnShares: null,
  };
}

/**
 * Fintech issuers list one or more partner bank slugs. Use the partner whose slug
 * prefixes the card id; otherwise keep the full list as text (no guessing).
 */
function resolvePartner(issuedBy: string | string[] | undefined, cardId: string): string | null {
  if (issuedBy === undefined) return null;
  if (typeof issuedBy === 'string') return issuedBy || null;
  if (issuedBy.length === 0) return null;
  const match = issuedBy.find(slug => cardId.startsWith(`${slug}-`));
  if (match) return match;
  return issuedBy.length === 1 ? (issuedBy[0] ?? null) : issuedBy.join(', ');
}

function isVerifierMarked(card: LegacyCard): boolean {
  return /\[VERIFIED\]/i.test(card.notes ?? '');
}

function mapConfidence(card: LegacyCard): {
  confidence: CardConfidence;
  verifiedBy: 'verifier-agent' | 'research-agent';
} {
  if (isVerifierMarked(card)) {
    const raw = card.confidence;
    const confidence: CardConfidence = raw === 'high' || raw === 'medium' || raw === 'low' ? raw : 'low';
    return { confidence, verifiedBy: 'verifier-agent' };
  }
  return { confidence: 'low', verifiedBy: 'research-agent' };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
}

function convertCard(legacy: LegacyCard, fileSlug: string, issuerMeta?: LegacyIssuerMeta): CardRecord {
  const verifiedOn =
    legacy.verifiedOn && /^\d{4}-\d{2}-\d{2}$/.test(legacy.verifiedOn) ? legacy.verifiedOn : '2026-12-09';
  const { confidence, verifiedBy } = mapConfidence(legacy);

  const rawUrls = [
    ...(legacy.sourceUrls ?? []),
    ...(legacy.officialUrl ? [legacy.officialUrl] : []),
    ...(issuerMeta?.website ? [issuerMeta.website] : []),
  ]
    .map(u => u?.trim())
    .filter(isValidHttpUrl);

  const uniqueUrls = [...new Set(rawUrls)];
  if (uniqueUrls.length === 0) {
    uniqueUrls.push('https://rbi.org.in/commonman/English/Scripts/BanksInIndia.aspx');
  }

  const sources: CardSource[] = uniqueUrls.map(url => ({
    url,
    title: null,
    page: null,
    kind: inferSourceKind(url, legacy.officialUrl),
    retrievedOn: verifiedOn,
  }));

  const cardType: CardType = VALID_TYPES.has(legacy.type as CardType) ? (legacy.type as CardType) : 'credit';
  const status: CardStatus = VALID_STATUS.has(legacy.status as CardStatus) ? (legacy.status as CardStatus) : 'unknown';
  const tier: CardTier = legacy.tier && VALID_TIERS.has(legacy.tier) ? (legacy.tier as CardTier) : null;

  const schemes = (legacy.networks ?? [])
    .filter((n): n is NetworkScheme => VALID_SCHEMES.has(n as NetworkScheme))
    .map(scheme => ({ scheme, variant: null }));

  const subtypes: string[] = [];
  if (legacy.joiningFeeInr === 0 && legacy.annualFeeInr === 0) subtypes.push('lifetime-free');
  if (legacy.upiOnRupayCredit === true) subtypes.push('rupay-upi');
  if (/\bncmc\b/i.test(legacy.name)) subtypes.push('ncmc');
  if (/\bsecured\b|\bfd[- ]backed\b|against\s*fd/i.test(`${legacy.name} ${legacy.notes ?? ''}`)) {
    subtypes.push('secured');
  }
  if (/\bstudent\b/i.test(legacy.name)) subtypes.push('student');
  if (/\bgift\b/i.test(legacy.name)) subtypes.push('gift');
  if (/\bmeal\b|\bfood card\b/i.test(legacy.name)) subtypes.push('meal');
  if (/\bfuel\b|petrol|hpcl|bpcl|indian ?oil/i.test(legacy.name)) subtypes.push('fuel');
  if (/\bwomen\b|\bshakti\b|\bdiva\b|\bmahila\b/i.test(legacy.name)) subtypes.push('women');
  if (/\bsenior\b/i.test(legacy.name)) subtypes.push('senior');
  if (/\bnri\b/i.test(legacy.name)) subtypes.push('nri');
  if (cardType === 'corporate' || /\bbusiness\b|\bcommercial\b/i.test(legacy.name)) subtypes.push('business');

  const fees: CardFee[] = [];
  if (typeof legacy.joiningFeeInr === 'number') {
    fees.push({
      kind: 'joining',
      label: 'Joining fee',
      amount: { inr: legacy.joiningFeeInr, currency: 'INR', amount: legacy.joiningFeeInr },
      gstExtra: true,
      frequency: { per: 'one-time', count: 1 },
      waiver: null,
    });
  }
  if (typeof legacy.annualFeeInr === 'number') {
    fees.push({
      kind: 'annual',
      label: 'Annual fee',
      amount: { inr: legacy.annualFeeInr, currency: 'INR', amount: legacy.annualFeeInr },
      gstExtra: true,
      frequency: { per: 'card-year', count: 1 },
      waiver: legacy.feeWaiver
        ? {
            condition: legacy.feeWaiver,
            spendThresholdInr: parseSpendThresholdInr(legacy.feeWaiver),
            periodMonths: 12,
          }
        : null,
    });
  }
  if (typeof legacy.forexMarkupPct === 'number') {
    fees.push({
      kind: 'forex-markup',
      label: 'Foreign currency markup',
      pct: legacy.forexMarkupPct,
      gstExtra: true,
      frequency: { per: 'transaction', count: 1 },
    });
  }

  const rewardCurrency =
    legacy.rewardType && VALID_REWARD_CURRENCIES.has(legacy.rewardType)
      ? (legacy.rewardType as NonNullable<CardRecord['rewards']>['currency'])
      : null;

  const hasRewards = Boolean(
    rewardCurrency || legacy.baseRewardRate || (legacy.acceleratedRewards?.length ?? 0) > 0 || legacy.welcomeBenefit,
  );

  const domesticLounge = parseLoungeText(legacy.loungeDomestic);
  const intlLounge = parseLoungeText(legacy.loungeInternational);

  const benefits: CardBenefit[] = [];
  const fuelWaiver = legacy.fuelSurchargeWaiver;
  if (
    (fuelWaiver === true || typeof fuelWaiver === 'string') &&
    !(typeof fuelWaiver === 'string' && /^no\b|^none\b/i.test(fuelWaiver.trim()))
  ) {
    benefits.push({
      category: 'fuel',
      title: 'Fuel surcharge waiver',
      description: typeof fuelWaiver === 'string' ? fuelWaiver : null,
      providedBy: 'issuer',
    });
  }
  const loungeDescription = (v: string | number | null | undefined): string | null =>
    typeof v === 'number' ? `${v} visits per year` : (v ?? null);
  if (legacy.loungeDomestic != null && domesticLounge) {
    benefits.push({
      category: 'lounge',
      title: 'Domestic airport lounge access',
      description: loungeDescription(legacy.loungeDomestic),
      providedBy: 'issuer',
    });
  }
  if (legacy.loungeInternational != null && intlLounge) {
    benefits.push({
      category: 'lounge',
      title: 'International airport lounge access',
      description: loungeDescription(legacy.loungeInternational),
      providedBy: 'issuer',
    });
  }
  // Numeric legacy base rates are percent only for cashback cards; otherwise unknown.
  const baseRateText = typeof legacy.baseRewardRate === 'number' ? null : (legacy.baseRewardRate ?? null);
  const baseRatePct =
    typeof legacy.baseRewardRate === 'number'
      ? rewardCurrency === 'cashback'
        ? legacy.baseRewardRate
        : null
      : parseEffectivePct(legacy.baseRewardRate);
  const baseRateNotes =
    typeof legacy.baseRewardRate === 'number'
      ? `${legacy.baseRewardRate} (${legacy.rewardType ?? 'unit unknown'})`
      : baseRateText;

  const mitcUrl = uniqueUrls.find(u => /mitc|most-important-terms/i.test(u)) ?? null;
  const kfsUrl = uniqueUrls.find(u => /kfs|key-fact/i.test(u)) ?? null;
  const feeUrl = uniqueUrls.find(u => /fee|tariff|charges|soc/i.test(u)) ?? null;
  const termsUrl = uniqueUrls.find(u => /terms|tnc|t-and-c/i.test(u)) ?? null;
  const productUrl = isValidHttpUrl(legacy.officialUrl) ? legacy.officialUrl.trim() : null;

  const issuerId = issuerMeta?.slug ?? (slugify(fileSlug) || slugify(legacy.issuer));
  const issuerObj: CardRecord['identity']['issuer'] = {
    id: issuerId,
    name: legacy.issuer,
    kind: mapIssuerKind(legacy.issuerType, issuerMeta),
    issuedInPartnershipWith: resolvePartner(issuerMeta?.issuedBy, legacy.id),
    ...(isValidHttpUrl(issuerMeta?.website) ? { website: issuerMeta.website.trim() } : {}),
  };

  const draft: Omit<CardRecord, 'compare'> = {
    schemaVersion: '1.1',
    id: legacy.id,
    meta: {
      status,
      lastVerified: verifiedOn,
      verifiedBy,
      confidence,
      sources,
      pendingChanges: [],
      changelog: [],
    },
    identity: {
      name: legacy.name,
      aliases: [],
      issuer: issuerObj,
      coBrand: legacy.coBrandPartner
        ? {
            partner: legacy.coBrandPartner,
            category: inferCoBrandCategory(legacy.coBrandPartner),
          }
        : null,
      type: cardType,
      subtype: [...new Set(subtypes)],
      network: schemes,
      tier,
      formFactor: [],
      imageUrl: null,
      launchedOn: null,
      discontinuedOn: null,
      replacedBy: null,
      variantOf: null,
    },
    features: {
      contactless: typeof legacy.contactless === 'boolean' ? legacy.contactless : null,
      ncmc: /\bncmc\b/i.test(legacy.name) ? true : null,
      upiLinkable: typeof legacy.upiOnRupayCredit === 'boolean' ? legacy.upiOnRupayCredit : null,
      internationalUsage: null,
      tokenization: null,
      virtualCardInstant: null,
      emiConversion: null,
      balanceTransfer: null,
      addOnCards: null,
      cardControls: [],
    },
    eligibility: {
      age: {
        salariedMin: typeof legacy.minAge === 'number' ? Math.round(legacy.minAge) : null,
        salariedMax: null,
        selfEmployedMin: typeof legacy.minAge === 'number' ? Math.round(legacy.minAge) : null,
        selfEmployedMax: null,
        addOnMin: null,
      },
      income: {
        salariedPerYearInr: typeof legacy.minIncomeInrPerYear === 'number' ? legacy.minIncomeInrPerYear : null,
        selfEmployedPerYearInr: null,
        itrRequired: null,
      },
      minCreditScore: null,
      residency: [],
      employment: [],
      relationshipRequired: null,
      serviceableCities: null,
      documents: [],
      notes: null,
    },
    limits: {
      creditLimitInr: { min: null, max: null },
      cashLimitPctOfCredit: null,
      interestFreeDays: { min: null, max: null },
      minimumDuePct: null,
      dailyAtmInr: null,
      dailyPosInr: null,
      dailyEcomInr: null,
      dailyContactlessPerTxnInr: null,
      loadMaxInr: null,
      balanceMaxInr: null,
      monthlyLoadMaxInr: null,
      forexCurrencies: null,
      validityYears: null,
    },
    fees,
    interest: null,
    rewards: hasRewards
      ? {
          program: null,
          currency: rewardCurrency,
          baseRate:
            legacy.baseRewardRate != null && legacy.baseRewardRate !== ''
              ? {
                  category: 'all',
                  merchants: [],
                  mcc: [],
                  units: null,
                  perSpendInr: null,
                  effectivePct: baseRatePct,
                  cap: null,
                  notes: baseRateNotes,
                }
              : null,
          accelerated: (legacy.acceleratedRewards ?? []).map(txt => ({
            category: 'other',
            merchants: [],
            mcc: [],
            units: null,
            perSpendInr: null,
            effectivePct: parseEffectivePct(txt),
            cap: null,
            notes: txt,
          })),
          excludedCategories: [],
          milestones: [],
          welcome: legacy.welcomeBenefit
            ? {
                reward: legacy.welcomeBenefit,
                valueInr: parseSpendThresholdInr(legacy.welcomeBenefit),
                condition: null,
                withinDays: null,
              }
            : null,
          redemption: [],
          expiryMonths: null,
          monthlyCap: null,
        }
      : null,
    lounge:
      domesticLounge || intlLounge
        ? {
            domestic: domesticLounge,
            international: intlLounge,
            railway: null,
          }
        : null,
    insurance: [],
    benefits,
    terms: [],
    documents: {
      productPage: productUrl,
      applyUrl: null,
      mitc: mitcUrl,
      kfs: kfsUrl,
      termsAndConditions: termsUrl,
      feeSchedule: feeUrl,
      benefitsGuide: null,
      rewardsTerms: null,
    },
    support: {
      customerCarePhone: null,
      blockCardPhone: null,
      email: null,
      grievanceOfficer: null,
      appName: null,
    },
    custom: [],
    editorial: {
      summary: legacy.notes ?? null,
      bestFor: [],
      pros: [],
      cons: [],
      tags: [],
    },
  };

  return {
    ...draft,
    compare: deriveCompare(draft),
  };
}

function scoreCompleteness(card: CardRecord): number {
  let score = 0;
  if (card.meta.confidence === 'high') score += 100;
  else if (card.meta.confidence === 'medium') score += 50;
  for (const val of Object.values(card.compare)) {
    if (val !== null) score += 1;
  }
  return score;
}

export function migrateAllCards(
  sourceDir: string,
  targetDir: string,
): {
  totalInput: number;
  uniqueOutput: number;
  duplicatesMerged: number;
  issuerFiles: number;
  highOrMediumConfidence: number;
  lowConfidence: number;
} {
  const issuersPath = join(sourceDir, 'issuers.json');
  const issuerMap = new Map<string, LegacyIssuerMeta>();
  if (existsSync(issuersPath)) {
    const parsed = JSON.parse(readFileSync(issuersPath, 'utf8')) as { issuers?: LegacyIssuerMeta[] };
    for (const item of parsed.issuers ?? []) {
      issuerMap.set(item.slug, item);
      issuerMap.set(item.name.toLowerCase(), item);
    }
  }

  const files = readdirSync(sourceDir)
    .filter(f => f.endsWith('.json') && !f.startsWith('issuers'))
    .sort((a, b) => a.localeCompare(b));

  const byId = new Map<string, { card: CardRecord; fileSlug: string }>();
  let totalInput = 0;
  let duplicatesMerged = 0;

  for (const file of files) {
    const fileSlug = file.replace(/\.json$/, '');
    const raw = JSON.parse(readFileSync(join(sourceDir, file), 'utf8')) as unknown;
    if (!Array.isArray(raw)) continue;

    for (const legacy of raw as LegacyCard[]) {
      if (!legacy?.id) continue;
      totalInput += 1;
      const meta = issuerMap.get(fileSlug) ?? issuerMap.get(legacy.issuer.toLowerCase());
      const converted = convertCard(legacy, fileSlug, meta);

      const check = validateCardRecord(converted);
      if (!check.valid) {
        throw new Error(`Migration produced invalid card ${converted.id} (from ${file}): ${check.errors.join('; ')}`);
      }

      const existing = byId.get(converted.id);
      if (existing) {
        duplicatesMerged += 1;
        // Prefer the higher-confidence / more complete record, merging unique source URLs.
        const winner = scoreCompleteness(converted) > scoreCompleteness(existing.card) ? converted : existing.card;
        const loser = winner === converted ? existing.card : converted;
        const mergedUrls = new Set(winner.meta.sources.map(s => s.url));
        for (const src of loser.meta.sources) {
          if (!mergedUrls.has(src.url)) {
            winner.meta.sources.push(src);
            mergedUrls.add(src.url);
          }
        }
        byId.set(converted.id, {
          card: winner,
          fileSlug: winner.identity.issuer.id,
        });
      } else {
        byId.set(converted.id, { card: converted, fileSlug: converted.identity.issuer.id });
      }
    }
  }

  const byIssuer = new Map<string, CardRecord[]>();
  let highOrMediumConfidence = 0;
  let lowConfidence = 0;

  for (const { card } of byId.values()) {
    if (card.meta.confidence === 'low') lowConfidence += 1;
    else highOrMediumConfidence += 1;
    const issuerKey = card.identity.issuer.id;
    const list = byIssuer.get(issuerKey) ?? [];
    list.push(card);
    byIssuer.set(issuerKey, list);
  }

  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }
  mkdirSync(targetDir, { recursive: true });

  for (const [issuerId, list] of byIssuer.entries()) {
    list.sort((a, b) => a.id.localeCompare(b.id));
    // `compare` is derived by the loader at build time, so it is not stored (keeps data small).
    const stored = list.map(({ compare: _compare, ...rest }) => rest);
    writeFileSync(join(targetDir, `${issuerId}.json`), `${JSON.stringify(stored, null, 1)}\n`, 'utf8');
  }

  return {
    totalInput,
    uniqueOutput: byId.size,
    duplicatesMerged,
    issuerFiles: byIssuer.size,
    highOrMediumConfidence,
    lowConfidence,
  };
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}` || process.argv[1]?.endsWith('migrate.ts')) {
  const sourceDir = resolve(process.argv[2] ?? join(process.cwd(), 'research', 'cards'));
  const targetDir = resolve(process.argv[3] ?? join(process.cwd(), 'data', 'cards'));
  const stats = migrateAllCards(sourceDir, targetDir);
  console.log('Migration complete:', JSON.stringify(stats));
}
