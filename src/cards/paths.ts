export const CARDS_ROOT = '/cards/';
export const CARDS_INDEX_JSON = '/cards/index.json';
export const COMPARE_DATA_BASE = '/cards/compare-data/';
export const LISTING_PAGE_SIZE = 50;

/** Route segments under /cards/ that card ids must never take. */
export const RESERVED_SEGMENTS = new Set(['all', 'compare', 'compare-data', 'issuers', 'index']);

export function cardPath(id: string): string {
  return `/cards/${id}/`;
}

export function issuerPath(id: string): string {
  return `/cards/issuers/${id}/`;
}

export function listingPath(page: number): string {
  return `/cards/all/${page}/`;
}

export function comparePath(ids: readonly string[] = []): string {
  return ids.length > 0 ? `/cards/compare/?cards=${ids.map(encodeURIComponent).join(',')}` : '/cards/compare/';
}
