import type { AttributeDef, CardConfidence, CardStatus, CardType, CompareValue } from './types.ts';

const NUMBER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export const NOT_KNOWN = 'Not known';

export function formatNumber(n: number): string {
  return NUMBER.format(n);
}

export function formatInr(n: number | null | undefined): string {
  return n === null || n === undefined ? NOT_KNOWN : `₹${NUMBER.format(n)}`;
}

/** Human text for one compare value. Unknown is always "Not known", never blank or zero. */
export function formatAttributeValue(
  def: Pick<AttributeDef, 'type' | 'unit'>,
  value: CompareValue | undefined,
): string {
  if (value === null || value === undefined) return NOT_KNOWN;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : 'None';
  if (typeof value === 'number') {
    const n = NUMBER.format(value);
    const unit = def.unit;
    if (unit === null) return n;
    if (unit === 'INR') return `₹${n}`;
    if (unit === 'INR/year') return `₹${n} a year`;
    if (unit.startsWith('%')) return `${n}${unit}`;
    return `${n} ${unit}`;
  }
  return humanize(value);
}

export function humanize(value: string): string {
  const text = value.replaceAll('-', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const CONFIDENCE_LABEL: Record<CardConfidence, string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
};

export const CONFIDENCE_HELP: Record<CardConfidence, string> = {
  high: 'Checked against the issuer’s own pages by a verifier.',
  medium: 'Checked by a verifier, but some details could not be confirmed.',
  low: 'Not yet checked by a verifier. Confirm every detail with the issuer.',
};

export const TYPE_LABEL: Record<CardType, string> = {
  credit: 'Credit card',
  debit: 'Debit card',
  prepaid: 'Prepaid card',
  forex: 'Forex card',
  corporate: 'Corporate card',
};

export const STATUS_LABEL: Record<CardStatus, string> = {
  active: 'Open to new applicants',
  'invite-only': 'Invite only',
  'closed-to-new': 'Closed to new applicants',
  discontinued: 'Discontinued',
  unknown: 'Status not known',
};

export const GROUP_LABEL: Record<string, string> = {
  identity: 'Card basics',
  meta: 'Data quality',
  features: 'Features',
  eligibility: 'Eligibility',
  limits: 'Limits',
  fees: 'Fees',
  interest: 'Interest',
  rewards: 'Rewards',
  lounge: 'Lounge access',
  insurance: 'Insurance',
  benefits: 'Benefits',
  documents: 'Documents',
  support: 'Support',
  value: 'Estimated yearly value',
};
