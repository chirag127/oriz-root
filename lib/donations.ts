export interface DonationTier {
  readonly id: string;
  readonly name: string;
  readonly cadence: string;
  /** Suggested amount in rupees; null means any amount. */
  readonly suggestedRupees: number | null;
  readonly perks: readonly string[];
}

export interface DonationOption {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly note: string;
}

export interface DonationEnv {
  readonly githubSponsorsOrg?: string;
  readonly githubSponsorsPersonal?: string;
  readonly buyMeACoffeeUrl?: string;
  readonly kofiUrl?: string;
  readonly razorpayLink?: string;
}

/** Recognition perks only. No paywall; every tool and guide stays free for everyone. */
export const DONATION_TIERS: readonly DonationTier[] = [
  {
    id: 'reader',
    name: 'Reader',
    cadence: 'One time',
    suggestedRupees: null,
    perks: [
      'Your name on the supporters list, only if you ask for it.',
      'A thank-you reply from the maintainer.',
    ],
  },
  {
    id: 'supporter',
    name: 'Supporter',
    cadence: 'Monthly',
    suggestedRupees: 100,
    perks: [
      'Everything in Reader.',
      'Early preview links to new tools before launch.',
      'A vote on which tool, dataset or guide we build next.',
    ],
  },
  {
    id: 'patron',
    name: 'Patron',
    cadence: 'Monthly',
    suggestedRupees: 1000,
    perks: [
      'Everything in Supporter.',
      'Your name or project name credited on the About page.',
      'A quarterly note on what supporter donations funded.',
    ],
  },
];

export function formatRupees(amount: number): string {
  return `Rs ${amount.toLocaleString('en-IN')}`;
}

export function buildUpiUri(upiId: string, payeeName = 'Oriz'): string {
  const params = new URLSearchParams({ pa: upiId.trim(), pn: payeeName.trim() || 'Oriz', cu: 'INR' });
  return `upi://pay?${params.toString()}`;
}

function safeHttps(raw: string | undefined): string | undefined {
  const v = raw?.trim();
  if (!v) return undefined;
  try {
    const parsed = new URL(v);
    return parsed.protocol === 'https:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function buildDonationOptions(env: DonationEnv): DonationOption[] {
  const out: DonationOption[] = [];
  const ghPersonal = env.githubSponsorsPersonal?.trim();
  if (ghPersonal) {
    out.push({
      id: 'github-personal',
      label: 'GitHub Sponsors',
      href: `https://github.com/sponsors/${encodeURIComponent(ghPersonal)}`,
      note: 'Zero platform fee for open-source maintainers.',
    });
  }
  const ghOrg = env.githubSponsorsOrg?.trim();
  if (ghOrg && ghOrg !== ghPersonal) {
    out.push({
      id: 'github-org',
      label: 'GitHub Sponsors (Org)',
      href: `https://github.com/sponsors/${encodeURIComponent(ghOrg)}`,
      note: 'Sponsor the organisation directly on GitHub.',
    });
  }
  const kofi = safeHttps(env.kofiUrl);
  if (kofi) out.push({ id: 'kofi', label: 'Ko-fi', href: kofi, note: 'One-time or monthly tip.' });
  const bmc = safeHttps(env.buyMeACoffeeUrl);
  if (bmc) out.push({ id: 'bmc', label: 'Buy Me a Coffee', href: bmc, note: 'Quick one-time support.' });
  const razorpay = safeHttps(env.razorpayLink);
  if (razorpay)
    out.push({
      id: 'razorpay',
      label: 'Razorpay (India)',
      href: razorpay,
      note: 'UPI, cards and netbanking.',
    });
  return out;
}
