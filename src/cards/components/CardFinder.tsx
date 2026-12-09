import { useEffect, useId, useMemo, useState } from 'react';
import { MAX_COMPARE } from '../compare.ts';
import {
  DEFAULT_FILTERS,
  filterAndSort,
  type FeeFilter,
  type FinderFilters,
  type LoungeFilter,
  type SortKey,
} from '../finder.ts';
import { formatInr, formatNumber, TYPE_LABEL } from '../format.ts';
import { CARDS_INDEX_JSON, cardPath, comparePath, issuerPath } from '../paths.ts';
import type { CardIndexItem, CardType, NetworkScheme } from '../types.ts';
import ConfidenceTag from './ConfidenceTag.tsx';

const PAGE_SIZE = 24;
const TYPES: CardType[] = ['credit', 'debit', 'prepaid', 'forex', 'corporate'];
const NETWORKS: NetworkScheme[] = ['Visa', 'Mastercard', 'RuPay', 'Amex', 'Diners', 'Discover', 'JCB', 'UnionPay'];

function readFilters(): FinderFilters {
  const p = new URLSearchParams(window.location.search);
  const pick = <T extends string>(key: string, fallback: T): T => (p.get(key) as T | null) ?? fallback;
  return {
    q: p.get('q') ?? '',
    type: pick('type', DEFAULT_FILTERS.type),
    network: pick('network', DEFAULT_FILTERS.network),
    issuer: pick('issuer', DEFAULT_FILTERS.issuer),
    fee: pick<FeeFilter>('fee', DEFAULT_FILTERS.fee),
    lounge: pick<LoungeFilter>('lounge', DEFAULT_FILTERS.lounge),
    reward: pick('reward', DEFAULT_FILTERS.reward),
    verifiedOnly: p.get('verified') === '1',
    sort: pick<SortKey>('sort', DEFAULT_FILTERS.sort),
  };
}

function writeFilters(f: FinderFilters): void {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  for (const key of ['type', 'network', 'issuer', 'fee', 'lounge', 'reward', 'sort'] as const) {
    if (f[key] !== DEFAULT_FILTERS[key]) p.set(key, f[key]);
  }
  if (f.verifiedOnly) p.set('verified', '1');
  const qs = p.toString();
  window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
}

export default function CardFinder() {
  const id = useId();
  const [items, setItems] = useState<CardIndexItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FinderFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    setFilters(readFilters());
    fetch(CARDS_INDEX_JSON)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<CardIndexItem[]>;
      })
      .then(setItems)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const update = (patch: Partial<FinderFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(1);
    writeFilters(next);
  };

  const issuers = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items ?? []) map.set(item.issuerId, item.issuerName);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'en'));
  }, [items]);

  const results = useMemo(() => (items ? filterAndSort(items, filters) : []), [items, filters]);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const togglePick = (cardId: string) =>
    setPicked(prev =>
      prev.includes(cardId) ? prev.filter(x => x !== cardId) : prev.length < MAX_COMPARE ? [...prev, cardId] : prev,
    );

  if (error) {
    return (
      <div className="alert alert--error" role="alert">
        <span className="alert__icon" aria-hidden="true">
          !
        </span>
        <div className="alert__body">
          <p>
            <span className="alert__label">Could not load cards.</span> {error}. Use the{' '}
            <a href="/cards/all/1/">full card list</a> instead.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>Find a card</h2>
      <div className="cards-controls">
        <div className="field">
          <label htmlFor={`${id}-q`}>Search by name, issuer or partner</label>
          <input
            className="input"
            type="search"
            id={`${id}-q`}
            value={filters.q}
            autoComplete="off"
            onChange={e => update({ q: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-type`}>Card type</label>
          <select
            className="select"
            id={`${id}-type`}
            value={filters.type}
            onChange={e => update({ type: e.target.value as FinderFilters['type'] })}
          >
            <option value="any">Any type</option>
            {TYPES.map(t => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-net`}>Network</label>
          <select
            className="select"
            id={`${id}-net`}
            value={filters.network}
            onChange={e => update({ network: e.target.value as FinderFilters['network'] })}
          >
            <option value="any">Any network</option>
            {NETWORKS.map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-iss`}>Issuer</label>
          <select
            className="select"
            id={`${id}-iss`}
            value={filters.issuer}
            onChange={e => update({ issuer: e.target.value })}
          >
            <option value="any">Any issuer</option>
            {issuers.map(([iid, name]) => (
              <option key={iid} value={iid}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-fee`}>Annual fee</label>
          <select
            className="select"
            id={`${id}-fee`}
            value={filters.fee}
            onChange={e => update({ fee: e.target.value as FeeFilter })}
          >
            <option value="any">Any fee</option>
            <option value="free">No annual fee</option>
            <option value="500">Up to ₹500</option>
            <option value="1000">Up to ₹1,000</option>
            <option value="5000">Up to ₹5,000</option>
            <option value="waivable">Free or waivable</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-lounge`}>Airport lounge</label>
          <select
            className="select"
            id={`${id}-lounge`}
            value={filters.lounge}
            onChange={e => update({ lounge: e.target.value as LoungeFilter })}
          >
            <option value="any">Any</option>
            <option value="domestic">Domestic lounge</option>
            <option value="international">International lounge</option>
            <option value="both">Both</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-rew`}>Rewards</label>
          <select
            className="select"
            id={`${id}-rew`}
            value={filters.reward}
            onChange={e => update({ reward: e.target.value })}
          >
            <option value="any">Any</option>
            <option value="cashback">Cashback</option>
            <option value="points">Points</option>
            <option value="miles">Miles</option>
            <option value="none">No rewards</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-sort`}>Sort by</label>
          <select
            className="select"
            id={`${id}-sort`}
            value={filters.sort}
            onChange={e => update({ sort: e.target.value as SortKey })}
          >
            <option value="name">Name (A to Z)</option>
            <option value="annual">Annual fee (lowest first)</option>
            <option value="joining">Joining fee (lowest first)</option>
            <option value="forex">Forex markup (lowest first)</option>
            <option value="lounge">Lounge visits (most first)</option>
            <option value="verified">Recently checked first</option>
          </select>
        </div>
      </div>
      <div className="choice">
        <input
          type="checkbox"
          id={`${id}-ver`}
          checked={filters.verifiedOnly}
          onChange={e => update({ verifiedOnly: e.target.checked })}
        />
        <label htmlFor={`${id}-ver`}>Only verifier-checked cards (high or medium confidence)</label>
      </div>
      <p className="hint">Cards with an unknown fee never match a fee limit. Unknown is not the same as free.</p>

      <p role="status">
        {items === null
          ? 'Loading cards…'
          : `${formatNumber(results.length)} of ${formatNumber(items.length)} cards match.`}
        {picked.length > 0 && ` ${picked.length} of ${MAX_COMPARE} picked to compare.`}
      </p>
      {picked.length >= 2 && (
        <p>
          <a className="btn" href={comparePath(picked)}>
            Compare {picked.length} picked cards
          </a>
        </p>
      )}

      <ul className="cards-results">
        {shown.map(item => (
          <li key={item.id}>
            <article className="card">
              <h3>
                <a href={cardPath(item.id)}>{item.name}</a>
              </h3>
              <p>
                <a href={issuerPath(item.issuerId)}>{item.issuerName}</a>
              </p>
              <dl className="cards-facts">
                <dt>Type</dt>
                <dd>
                  {TYPE_LABEL[item.type]}
                  {item.networks.length > 0 ? `, ${item.networks.join(', ')}` : ''}
                </dd>
                <dt>Annual fee</dt>
                <dd>
                  {formatInr(item.annualFeeInr)}
                  {item.annualWaivable ? ' (waivable)' : ''}
                </dd>
                <dt>Lounge</dt>
                <dd>
                  {item.loungeDomestic || item.loungeInternational
                    ? [item.loungeDomestic && 'Domestic', item.loungeInternational && 'International']
                        .filter(Boolean)
                        .join(' and ')
                    : 'None listed'}
                </dd>
                <dt>Data</dt>
                <dd>
                  <ConfidenceTag level={item.confidence} />
                </dd>
              </dl>
              <div className="choice">
                <input
                  type="checkbox"
                  id={`${id}-pick-${item.id}`}
                  checked={picked.includes(item.id)}
                  disabled={!picked.includes(item.id) && picked.length >= MAX_COMPARE}
                  onChange={() => togglePick(item.id)}
                />
                <label htmlFor={`${id}-pick-${item.id}`}>Pick to compare</label>
              </div>
            </article>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <nav className="cards-pager" aria-label="Result pages">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            Previous page
          </button>
          <p>
            Page {current} of {pages}
          </p>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            Next page
          </button>
        </nav>
      )}
    </section>
  );
}
