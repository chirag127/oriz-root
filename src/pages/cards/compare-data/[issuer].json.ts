import type { APIRoute } from 'astro';
import { getCardsByIssuer, getIssuers } from '../../../cards/loader';

// One file per issuer (not per card) keeps the dist file count low.
// Only known values are written; a missing key means "Not known".
export function getStaticPaths() {
  return getIssuers().map(issuer => ({ params: { issuer: issuer.id } }));
}

export const GET: APIRoute = ({ params }) => {
  const out: Record<string, Record<string, unknown>> = {};
  for (const card of getCardsByIssuer(params.issuer ?? '')) {
    out[card.id] = Object.fromEntries(Object.entries(card.compare).filter(([, v]) => v !== null));
  }
  return new Response(JSON.stringify(out), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
