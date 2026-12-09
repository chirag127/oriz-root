export interface DonationEnv {
  readonly githubSponsorsOrg?: string;
  readonly githubSponsorsPersonal?: string;
  readonly buyMeACoffeeUrl?: string;
  readonly kofiUrl?: string;
  readonly razorpayLink?: string;
}

export interface DonationOption {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly note: string;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function httpsUrl(value: string | undefined): string | undefined {
  const v = clean(value);
  if (!v) return undefined;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Builds the visible donation options; any option whose env value is missing or invalid is left out. */
export function buildDonationOptions(env: DonationEnv): DonationOption[] {
  const options: DonationOption[] = [];
  const org = clean(env.githubSponsorsOrg);
  if (org) {
    options.push({
      id: 'github-org',
      label: 'GitHub Sponsors (Oriz)',
      href: `https://github.com/sponsors/${encodeURIComponent(org)}`,
      note: 'Monthly or one-time, through GitHub.',
    });
  }
  const personal = clean(env.githubSponsorsPersonal);
  if (personal) {
    options.push({
      id: 'github-personal',
      label: 'GitHub Sponsors (maintainer)',
      href: `https://github.com/sponsors/${encodeURIComponent(personal)}`,
      note: 'Support the maintainer directly.',
    });
  }
  const razorpay = httpsUrl(env.razorpayLink);
  if (razorpay) {
    options.push({ id: 'razorpay', label: 'Razorpay', href: razorpay, note: 'Cards, UPI and net banking in India.' });
  }
  const bmc = httpsUrl(env.buyMeACoffeeUrl);
  if (bmc) {
    options.push({ id: 'bmc', label: 'Buy Me a Coffee', href: bmc, note: 'International cards.' });
  }
  const kofi = httpsUrl(env.kofiUrl);
  if (kofi) {
    options.push({ id: 'kofi', label: 'Ko-fi', href: kofi, note: 'International cards and PayPal.' });
  }
  return options;
}

/** UPI deep link per NPCI UPI linking spec: upi://pay?pa=<vpa>&pn=<name>&cu=INR. */
export function buildUpiUri(vpa: string, payeeName: string): string {
  const params = new URLSearchParams({ pa: vpa.trim(), pn: payeeName.trim(), cu: 'INR' });
  return `upi://pay?${params.toString()}`;
}
