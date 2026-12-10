import { useEffect, useId, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Columns3, Search } from 'lucide-react';
import { StatusAlert } from '@/components/StatusAlert';
import { buttonVariants, Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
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

function SelectBox({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} className="w-full" value={value} onChange={e => onChange(e.target.value)}>
        {children}
      </NativeSelect>
    </div>
  );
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
      <StatusAlert kind="error" title="Could not load cards.">
        {error}. Use the <a href="/cards/all/1/">full card list</a> instead.
      </StatusAlert>
    );
  }

  return (
    <section aria-labelledby={`${id}-h`} className="flex flex-col gap-6">
      <h2 id={`${id}-h`} className="text-2xl font-bold tracking-tight">
        Find a card
      </h2>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor={`${id}-q`}>Search by name, issuer or partner</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                className="pl-8"
                type="search"
                id={`${id}-q`}
                value={filters.q}
                autoComplete="off"
                onChange={e => update({ q: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SelectBox
              id={`${id}-type`}
              label="Card type"
              value={filters.type}
              onChange={v => update({ type: v as FinderFilters['type'] })}
            >
              <NativeSelectOption value="any">Any type</NativeSelectOption>
              {TYPES.map(t => (
                <NativeSelectOption key={t} value={t}>
                  {TYPE_LABEL[t]}
                </NativeSelectOption>
              ))}
            </SelectBox>
            <SelectBox
              id={`${id}-net`}
              label="Network"
              value={filters.network}
              onChange={v => update({ network: v as FinderFilters['network'] })}
            >
              <NativeSelectOption value="any">Any network</NativeSelectOption>
              {NETWORKS.map(n => (
                <NativeSelectOption key={n} value={n}>
                  {n}
                </NativeSelectOption>
              ))}
            </SelectBox>
            <SelectBox id={`${id}-iss`} label="Issuer" value={filters.issuer} onChange={v => update({ issuer: v })}>
              <NativeSelectOption value="any">Any issuer</NativeSelectOption>
              {issuers.map(([iid, name]) => (
                <NativeSelectOption key={iid} value={iid}>
                  {name}
                </NativeSelectOption>
              ))}
            </SelectBox>
            <SelectBox
              id={`${id}-fee`}
              label="Annual fee"
              value={filters.fee}
              onChange={v => update({ fee: v as FeeFilter })}
            >
              <NativeSelectOption value="any">Any fee</NativeSelectOption>
              <NativeSelectOption value="free">No annual fee</NativeSelectOption>
              <NativeSelectOption value="500">Up to ₹500</NativeSelectOption>
              <NativeSelectOption value="1000">Up to ₹1,000</NativeSelectOption>
              <NativeSelectOption value="5000">Up to ₹5,000</NativeSelectOption>
              <NativeSelectOption value="waivable">Free or waivable</NativeSelectOption>
            </SelectBox>
            <SelectBox
              id={`${id}-lounge`}
              label="Airport lounge"
              value={filters.lounge}
              onChange={v => update({ lounge: v as LoungeFilter })}
            >
              <NativeSelectOption value="any">Any</NativeSelectOption>
              <NativeSelectOption value="domestic">Domestic lounge</NativeSelectOption>
              <NativeSelectOption value="international">International lounge</NativeSelectOption>
              <NativeSelectOption value="both">Both</NativeSelectOption>
            </SelectBox>
            <SelectBox id={`${id}-rew`} label="Rewards" value={filters.reward} onChange={v => update({ reward: v })}>
              <NativeSelectOption value="any">Any</NativeSelectOption>
              <NativeSelectOption value="cashback">Cashback</NativeSelectOption>
              <NativeSelectOption value="points">Points</NativeSelectOption>
              <NativeSelectOption value="miles">Miles</NativeSelectOption>
              <NativeSelectOption value="none">No rewards</NativeSelectOption>
            </SelectBox>
            <SelectBox
              id={`${id}-sort`}
              label="Sort by"
              value={filters.sort}
              onChange={v => update({ sort: v as SortKey })}
            >
              <NativeSelectOption value="name">Name (A to Z)</NativeSelectOption>
              <NativeSelectOption value="annual">Annual fee (lowest first)</NativeSelectOption>
              <NativeSelectOption value="joining">Joining fee (lowest first)</NativeSelectOption>
              <NativeSelectOption value="forex">Forex markup (lowest first)</NativeSelectOption>
              <NativeSelectOption value="lounge">Lounge visits (most first)</NativeSelectOption>
              <NativeSelectOption value="verified">Recently checked first</NativeSelectOption>
            </SelectBox>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${id}-ver`}
              checked={filters.verifiedOnly}
              onCheckedChange={v => update({ verifiedOnly: v === true })}
            />
            <Label htmlFor={`${id}-ver`} className="font-normal">
              Only verifier-checked cards (high or medium confidence)
            </Label>
          </div>
          <p className="text-sm text-muted-foreground">
            Cards with an unknown fee never match a fee limit. Unknown is not the same as free.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm font-medium">
          {items === null
            ? 'Loading cards…'
            : `${formatNumber(results.length)} of ${formatNumber(items.length)} cards match.`}
          {picked.length > 0 && ` ${picked.length} of ${MAX_COMPARE} picked to compare.`}
        </p>
        {picked.length >= 2 && (
          <a className={buttonVariants()} href={comparePath(picked)}>
            <Columns3 aria-hidden="true" />
            Compare {picked.length} picked cards
          </a>
        )}
      </div>

      <ul className="card-grid" role="list">
        {shown.map(item => (
          <li key={item.id}>
            <Card className="h-full" size="sm">
              <CardHeader>
                <CardTitle>
                  <h3 className="text-base font-semibold">
                    <a href={cardPath(item.id)} className="hover:underline">
                      {item.name}
                    </a>
                  </h3>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  <a href={issuerPath(item.issuerId)} className="hover:underline">
                    {item.issuerName}
                  </a>
                </p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="wrap-anywhere">
                    {TYPE_LABEL[item.type]}
                    {item.networks.length > 0 ? `, ${item.networks.join(', ')}` : ''}
                  </dd>
                  <dt className="text-muted-foreground">Annual fee</dt>
                  <dd>
                    {formatInr(item.annualFeeInr)}
                    {item.annualWaivable ? ' (waivable)' : ''}
                  </dd>
                  <dt className="text-muted-foreground">Lounge</dt>
                  <dd>
                    {item.loungeDomestic || item.loungeInternational
                      ? [item.loungeDomestic && 'Domestic', item.loungeInternational && 'International']
                          .filter(Boolean)
                          .join(' and ')
                      : 'None listed'}
                  </dd>
                  <dt className="text-muted-foreground">Data</dt>
                  <dd>
                    <ConfidenceTag level={item.confidence} />
                  </dd>
                </dl>
                <div className="mt-auto flex items-center gap-2 border-t pt-3">
                  <Checkbox
                    id={`${id}-pick-${item.id}`}
                    checked={picked.includes(item.id)}
                    disabled={!picked.includes(item.id) && picked.length >= MAX_COMPARE}
                    onCheckedChange={() => togglePick(item.id)}
                  />
                  <Label htmlFor={`${id}-pick-${item.id}`} className="font-normal">
                    Pick to compare
                  </Label>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <nav className="flex flex-wrap items-center justify-center gap-3" aria-label="Result pages">
          <Button type="button" variant="outline" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            <ArrowLeft aria-hidden="true" />
            Previous page
          </Button>
          <p className="text-sm">
            Page {current} of {pages}
          </p>
          <Button type="button" variant="outline" disabled={current >= pages} onClick={() => setPage(current + 1)}>
            Next page
            <ArrowRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </section>
  );
}
