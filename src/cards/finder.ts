import type { CardIndexItem, CardType, NetworkScheme } from './types.ts';

export type FeeFilter = 'any' | 'free' | '500' | '1000' | '5000' | 'waivable';
export type LoungeFilter = 'any' | 'domestic' | 'international' | 'both';
export type SortKey = 'name' | 'annual' | 'joining' | 'forex' | 'lounge' | 'verified';

export interface FinderFilters {
  q: string;
  type: CardType | 'any';
  network: NetworkScheme | 'any';
  issuer: string;
  fee: FeeFilter;
  lounge: LoungeFilter;
  reward: string;
  verifiedOnly: boolean;
  sort: SortKey;
}

export const DEFAULT_FILTERS: FinderFilters = {
  q: '',
  type: 'any',
  network: 'any',
  issuer: 'any',
  fee: 'any',
  lounge: 'any',
  reward: 'any',
  verifiedOnly: false,
  sort: 'name',
};

function nullLast(a: number | null, b: number | null, dir: 1 | -1): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * dir;
}

function feeMatches(item: CardIndexItem, fee: FeeFilter): boolean {
  if (fee === 'any') return true;
  if (fee === 'waivable') return item.annualWaivable || item.annualFeeInr === 0;
  // Cards with an unknown fee never match a fee limit: unknown is not free.
  if (item.annualFeeInr === null) return false;
  if (fee === 'free') return item.annualFeeInr === 0;
  return item.annualFeeInr <= Number(fee);
}

function loungeMatches(item: CardIndexItem, lounge: LoungeFilter): boolean {
  switch (lounge) {
    case 'any':
      return true;
    case 'domestic':
      return item.loungeDomestic;
    case 'international':
      return item.loungeInternational;
    case 'both':
      return item.loungeDomestic && item.loungeInternational;
  }
}

export function filterAndSort(items: readonly CardIndexItem[], f: FinderFilters): CardIndexItem[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = items.filter(item => {
    if (f.verifiedOnly && item.confidence === 'low') return false;
    if (f.type !== 'any' && item.type !== f.type) return false;
    if (f.network !== 'any' && !item.networks.includes(f.network)) return false;
    if (f.issuer !== 'any' && item.issuerId !== f.issuer) return false;
    if (f.reward !== 'any' && item.rewardCurrency !== f.reward) return false;
    if (!feeMatches(item, f.fee)) return false;
    if (!loungeMatches(item, f.lounge)) return false;
    if (words.length > 0) {
      const hay = `${item.name} ${item.issuerName} ${item.coBrandPartner ?? ''}`.toLowerCase();
      if (!words.every(w => hay.includes(w))) return false;
    }
    return true;
  });

  const byName = (a: CardIndexItem, b: CardIndexItem) => a.name.localeCompare(b.name, 'en');
  out.sort((a, b) => {
    let r = 0;
    switch (f.sort) {
      case 'annual':
        r = nullLast(a.annualFeeInr, b.annualFeeInr, 1);
        break;
      case 'joining':
        r = nullLast(a.joiningFeeInr, b.joiningFeeInr, 1);
        break;
      case 'forex':
        r = nullLast(a.forexMarkupPct, b.forexMarkupPct, 1);
        break;
      case 'lounge':
        r = nullLast(
          a.loungeDomesticVisits === null && a.loungeInternationalVisits === null
            ? null
            : (a.loungeDomesticVisits ?? 0) + (a.loungeInternationalVisits ?? 0),
          b.loungeDomesticVisits === null && b.loungeInternationalVisits === null
            ? null
            : (b.loungeDomesticVisits ?? 0) + (b.loungeInternationalVisits ?? 0),
          -1,
        );
        break;
      case 'verified':
        r = b.lastVerified.localeCompare(a.lastVerified);
        break;
      case 'name':
        r = 0;
    }
    return r !== 0 ? r : byName(a, b);
  });
  return out;
}
