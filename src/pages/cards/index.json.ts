import { loadAllCards, toCardIndexItem } from '../../cards/loader';

// Compact list of every card for the finder and compare picker islands.
export function GET(): Response {
  const items = loadAllCards().map(toCardIndexItem);
  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
