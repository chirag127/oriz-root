import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import { renderSVG } from 'uqr';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { Badge } from '@/components/ui/badge';
import { buildDonationOptions, buildUpiUri, DONATION_TIERS, formatRupees } from '@/lib/donations';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Support plans',
  description: 'Oriz is free for everyone. Voluntary support plans with recognition perks only.',
  path: '/support/',
});

const OPTIONS = buildDonationOptions({
  githubSponsorsOrg: process.env.NEXT_PUBLIC_GITHUB_SPONSORS_ORG,
  githubSponsorsPersonal: process.env.NEXT_PUBLIC_GITHUB_SPONSORS_PERSONAL,
  buyMeACoffeeUrl: process.env.NEXT_PUBLIC_BUYMEACOFFEE_URL,
  kofiUrl: process.env.NEXT_PUBLIC_KOFI_URL,
  razorpayLink: process.env.NEXT_PUBLIC_RAZORPAY_LINK,
});
const UPI_ID = process.env.NEXT_PUBLIC_UPI_ID?.trim();
const UPI_SVG = UPI_ID
  ? renderSVG(buildUpiUri(UPI_ID, process.env.NEXT_PUBLIC_UPI_NAME ?? 'Oriz'), { border: 2 })
  : undefined;

export default function SupportPage() {
  return (
    <>
      <PageIntro
        title="Support plans"
        lead="Every tool and guide stays free. Donations pay for hosting, data checks and new tools."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Support', href: '/support/' },
        ]}
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="secondary">100% voluntary</Badge>
          <Badge variant="outline">No paywall</Badge>
          <Badge variant="outline">Recognition-only perks</Badge>
        </div>
      </PageIntro>
      <div className="space-y-10">
        <ul className="grid gap-4 md:grid-cols-3">
          {DONATION_TIERS.map((tier) => (
            <li key={tier.id} className="flex flex-col rounded-xl border bg-card p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{tier.name}</h2>
                <Badge variant={tier.id === 'supporter' ? 'default' : 'secondary'}>{tier.cadence}</Badge>
              </div>
              <p className="mt-3 text-2xl font-bold">
                {tier.suggestedRupees === null ? 'Any amount' : formatRupees(tier.suggestedRupees)}
                {tier.suggestedRupees !== null && (
                  <span className="text-sm font-normal text-muted-foreground"> / month suggested</span>
                )}
              </p>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
                    {perk}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <section aria-labelledby="support-channels" className="space-y-4">
          <h2 id="support-channels" className="text-xl font-semibold">
            Ways to give
          </h2>
          {OPTIONS.length === 0 && !UPI_SVG ? (
            <p className="rounded-xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
              Donation channels are not open yet. Thank you for wanting to help. For now, sharing Oriz with a
              friend is the best support.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {OPTIONS.length > 0 && (
                <ul className="space-y-2">
                  {OPTIONS.map((o) => (
                    <li key={o.id}>
                      <a
                        href={o.href}
                        rel="noopener"
                        className="oriz-card-link block rounded-xl border bg-card p-4"
                      >
                        <span className="font-medium">{o.label}</span>
                        <span className="block text-sm text-muted-foreground">{o.note}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {UPI_SVG && (
                <figure className="w-fit rounded-xl border bg-white p-4">
                  {/* biome-ignore lint/performance/noImgElement: static export; the QR is a build-time SVG data URI */}
                  <img
                    className="size-56"
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(UPI_SVG)}`}
                    alt="UPI QR code to donate to Oriz"
                    width={224}
                    height={224}
                  />
                  <figcaption className="mt-2 text-center text-xs text-neutral-700">
                    Scan with any UPI app
                  </figcaption>
                </figure>
              )}
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Donations are gifts, not purchases. See the{' '}
            <SmartLink href="/legal/#ads" className="underline">
              disclosures
            </SmartLink>
            .
          </p>
        </section>
      </div>
    </>
  );
}
