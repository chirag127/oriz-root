import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deriveCompare } from './derive-compare.ts';
import { validateCardRecord } from './validate.ts';
import type { CardCompareItem, CardIndexItem, CardRecord, CardType, IssuerSummary, NetworkScheme } from './types.ts';

const DEFAULT_CARDS_DIR = resolve(process.cwd(), 'data', 'cards');
// Age-based attributes (days since verified, years since launch) are measured at build time.
const BUILD_DATE = new Date();

let cachedCards: CardRecord[] | null = null;
let cachedDir: string | null = null;

export function clearCardCache(): void {
  cachedCards = null;
  cachedDir = null;
}

/**
 * Loads every card JSON file from `data/cards/*.json` (each file may hold one
 * card object or an array of card objects; files starting with `_` are skipped),
 * derives the 319-attribute `compare` map from rich fields, and validates every
 * record against `src/cards/schema/card.schema.json` using Ajv.
 */
export function loadAllCards(cardsDir = DEFAULT_CARDS_DIR): CardRecord[] {
  if (cachedCards && cachedDir === cardsDir) {
    return cachedCards;
  }

  if (!existsSync(cardsDir)) {
    return [];
  }

  const files = readdirSync(cardsDir)
    .filter(name => name.endsWith('.json') && !name.startsWith('_'))
    .sort((a, b) => a.localeCompare(b));

  const seenIds = new Set<string>();
  const cards: CardRecord[] = [];
  const validationErrors: string[] = [];

  for (const file of files) {
    const fullPath = join(cardsDir, file);
    const raw = JSON.parse(readFileSync(fullPath, 'utf8')) as unknown;
    const records = Array.isArray(raw) ? raw : [raw];

    for (const item of records) {
      if (!item || typeof item !== 'object') {
        validationErrors.push(`${file}: entry is not an object`);
        continue;
      }
      const draft = item as Omit<CardRecord, 'compare'> & { compare?: CardRecord['compare'] };
      const enriched: CardRecord = {
        ...draft,
        compare: deriveCompare(draft, BUILD_DATE),
      };

      const check = validateCardRecord(enriched);
      if (!check.valid) {
        validationErrors.push(`${file} (${enriched.id ?? 'unknown'}): ${check.errors.slice(0, 3).join('; ')}`);
        continue;
      }

      if (seenIds.has(enriched.id)) {
        validationErrors.push(`${file}: duplicate card id "${enriched.id}"`);
        continue;
      }
      seenIds.add(enriched.id);
      cards.push(enriched);
    }
  }

  if (validationErrors.length > 0) {
    throw new Error(
      `Card validation failed (${validationErrors.length} error(s)):\n${validationErrors.slice(0, 10).join('\n')}`,
    );
  }

  cards.sort((a, b) => {
    const issuerCmp = a.identity.issuer.name.localeCompare(b.identity.issuer.name);
    return issuerCmp !== 0 ? issuerCmp : a.identity.name.localeCompare(b.identity.name);
  });

  cachedCards = cards;
  cachedDir = cardsDir;
  return cards;
}

export function getCardById(id: string, cardsDir = DEFAULT_CARDS_DIR): CardRecord | undefined {
  return loadAllCards(cardsDir).find(c => c.id === id);
}

export function getIssuers(cardsDir = DEFAULT_CARDS_DIR): IssuerSummary[] {
  const map = new Map<string, IssuerSummary>();
  for (const card of loadAllCards(cardsDir)) {
    const { issuer, type } = card.identity;
    let entry = map.get(issuer.id);
    if (!entry) {
      entry = {
        id: issuer.id,
        name: issuer.name,
        kind: issuer.kind ?? null,
        website: issuer.website ?? null,
        totalCards: 0,
        countsByType: { credit: 0, debit: 0, prepaid: 0, forex: 0, corporate: 0 },
        verifiedCards: 0,
      };
      map.set(issuer.id, entry);
    }
    entry.totalCards += 1;
    entry.countsByType[type as CardType] += 1;
    if (card.meta.confidence !== 'low') {
      entry.verifiedCards += 1;
    }
    if (!entry.website && issuer.website) {
      entry.website = issuer.website;
    }
  }
  return [...map.values()].sort((a, b) => b.totalCards - a.totalCards || a.name.localeCompare(b.name));
}

export function getCardsByIssuer(issuerId: string, cardsDir = DEFAULT_CARDS_DIR): CardRecord[] {
  return loadAllCards(cardsDir).filter(c => c.identity.issuer.id === issuerId);
}

/**
 * Cards eligible for side-by-side comparison by default.
 * Low-confidence cards are excluded unless explicitly requested.
 */
export function getComparableCards(includeLowConfidence = false, cardsDir = DEFAULT_CARDS_DIR): CardRecord[] {
  const all = loadAllCards(cardsDir);
  return includeLowConfidence ? all : all.filter(c => c.meta.confidence !== 'low');
}

export function toCardIndexItem(card: CardRecord): CardIndexItem {
  const c = card.compare;
  const domVisits = typeof c['lounge.domestic.visitsPerYear'] === 'number' ? c['lounge.domestic.visitsPerYear'] : null;
  const domUnlimited = c['lounge.domestic.unlimited'] === true;
  const intlVisits =
    typeof c['lounge.international.visitsPerYear'] === 'number' ? c['lounge.international.visitsPerYear'] : null;
  const intlUnlimited = c['lounge.international.unlimited'] === true;

  return {
    id: card.id,
    name: card.identity.name,
    issuerId: card.identity.issuer.id,
    issuerName: card.identity.issuer.name,
    issuerKind: card.identity.issuer.kind ?? null,
    type: card.identity.type,
    tier: card.identity.tier ?? null,
    networks: (card.identity.network ?? []).map(n => n.scheme).filter((s): s is NetworkScheme => Boolean(s)),
    coBrandPartner: card.identity.coBrand?.partner ?? null,
    status: card.meta.status,
    confidence: card.meta.confidence,
    lastVerified: card.meta.lastVerified,
    joiningFeeInr: typeof c['fees.joining.inr'] === 'number' ? c['fees.joining.inr'] : null,
    annualFeeInr: typeof c['fees.annual.inr'] === 'number' ? c['fees.annual.inr'] : null,
    annualWaivable: c['fees.annual.waivable'] === true,
    forexMarkupPct: typeof c['fees.forex-markup.pct'] === 'number' ? c['fees.forex-markup.pct'] : null,
    rewardCurrency: typeof c['rewards.currency'] === 'string' ? c['rewards.currency'] : null,
    loungeDomestic: domUnlimited || (domVisits !== null && domVisits > 0) || Boolean(card.lounge?.domestic),
    loungeDomesticVisits: domVisits,
    loungeInternational:
      intlUnlimited || (intlVisits !== null && intlVisits > 0) || Boolean(card.lounge?.international),
    loungeInternationalVisits: intlVisits,
    upiLinkable: typeof c['features.upiLinkable'] === 'boolean' ? c['features.upiLinkable'] : null,
  };
}

export function toCardCompareItem(card: CardRecord): CardCompareItem {
  return {
    id: card.id,
    name: card.identity.name,
    issuerId: card.identity.issuer.id,
    issuerName: card.identity.issuer.name,
    type: card.identity.type,
    confidence: card.meta.confidence,
    status: card.meta.status,
    lastVerified: card.meta.lastVerified,
    compare: card.compare,
  };
}
