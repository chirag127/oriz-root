import { useEffect, useId, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { StatusAlert } from '@/components/StatusAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { diffRow, MAX_COMPARE, MIN_COMPARE, parseSelection } from '../compare.ts';
import { formatAttributeValue, GROUP_LABEL, TYPE_LABEL } from '../format.ts';
import { CARDS_INDEX_JSON, COMPARE_DATA_BASE, cardPath, comparePath } from '../paths.ts';
import type { AttributeDef, CardIndexItem, CompareMap } from '../types.ts';
import ConfidenceTag from './ConfidenceTag.tsx';

export type SlimAttribute = Pick<AttributeDef, 'key' | 'label' | 'group' | 'type' | 'unit' | 'better'>;

interface Props {
  attributes: SlimAttribute[];
}

type IssuerChunk = Record<string, CompareMap>;

export default function CardCompare({ attributes }: Props) {
  const id = useId();
  const [index, setIndex] = useState<CardIndexItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [includeLow, setIncludeLow] = useState(false);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [query, setQuery] = useState('');
  const [chunks, setChunks] = useState<Record<string, IssuerChunk>>({});

  useEffect(() => {
    setSelected(parseSelection(window.location.search));
    fetch(CARDS_INDEX_JSON)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<CardIndexItem[]>;
      })
      .then(setIndex)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const byId = useMemo(() => new Map((index ?? []).map(i => [i.id, i])), [index]);
  const pickedItems = selected.map(s => byId.get(s)).filter((x): x is CardIndexItem => Boolean(x));
  const lowPicked = pickedItems.filter(i => i.confidence === 'low');
  const columns = includeLow ? pickedItems : pickedItems.filter(i => i.confidence !== 'low');

  useEffect(() => {
    const need = [...new Set(columns.map(c => c.issuerId))].filter(iss => !(iss in chunks));
    for (const iss of need) {
      fetch(`${COMPARE_DATA_BASE}${iss}.json`)
        .then(r => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json() as Promise<IssuerChunk>;
        })
        .then(data => setChunks(prev => ({ ...prev, [iss]: data })))
        .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    }
  }, [columns, chunks]);

  const setSelection = (ids: string[]) => {
    setSelected(ids);
    window.history.replaceState(null, '', comparePath(ids));
  };

  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!index || words.length === 0) return [];
    return index
      .filter(i => (includeLow || i.confidence !== 'low') && !selected.includes(i.id))
      .filter(i => {
        const hay = `${i.name} ${i.issuerName}`.toLowerCase();
        return words.every(w => hay.includes(w));
      })
      .slice(0, 20);
  }, [index, query, includeLow, selected]);

  const groups = useMemo(() => {
    const out: Array<{ group: string; attrs: SlimAttribute[] }> = [];
    for (const a of attributes) {
      const last = out[out.length - 1];
      if (last && last.group === a.group) last.attrs.push(a);
      else out.push({ group: a.group, attrs: [a] });
    }
    return out;
  }, [attributes]);

  const valuesFor = (key: string) =>
    columns.map(c => {
      const chunk = chunks[c.issuerId];
      return chunk ? (chunk[c.id]?.[key] ?? null) : undefined;
    });
  const ready = columns.every(c => c.issuerId in chunks);

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <StatusAlert kind="error" title="Could not load compare data.">
          {error}
        </StatusAlert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={`${id}-pick`} className="text-lg font-semibold tracking-tight">
              Pick 2 to 4 cards
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <section aria-labelledby={`${id}-pick`} className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Checkbox id={`${id}-low`} checked={includeLow} onCheckedChange={v => setIncludeLow(v === true)} />
              <Label htmlFor={`${id}-low`} className="font-normal">
                Include low-confidence cards (not yet checked by a verifier)
              </Label>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-q`}>Find a card by name or issuer</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  className="pl-8"
                  type="search"
                  id={`${id}-q`}
                  value={query}
                  autoComplete="off"
                  disabled={selected.length >= MAX_COMPARE}
                  aria-describedby={`${id}-q-hint`}
                  onChange={e => setQuery(e.target.value)}
                />
              </div>
              <p className="text-sm text-muted-foreground" id={`${id}-q-hint`}>
                {selected.length >= MAX_COMPARE
                  ? `You have picked the most cards (${MAX_COMPARE}). Remove one to add another.`
                  : 'Matching cards appear below. Up to 20 are shown.'}
              </p>
            </div>
            {matches.length > 0 && (
              <ul className="grid gap-2 sm:grid-cols-2" aria-label="Matching cards">
                {matches.map(m => (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
                  >
                    <span className="min-w-0 text-sm">
                      <span className="font-medium">{m.name}</span>
                      <span className="block text-muted-foreground">
                        {m.issuerName}, {TYPE_LABEL[m.type]}
                      </span>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Add ${m.name}`}
                      onClick={() => {
                        setSelection([...selected, m.id]);
                        setQuery('');
                      }}
                    >
                      <Plus aria-hidden="true" />
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {pickedItems.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">Picked cards</h3>
                <ul className="flex flex-wrap gap-2">
                  {pickedItems.map(p => (
                    <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 py-1 pr-1 pl-3">
                      <a href={cardPath(p.id)} className="text-sm font-medium hover:underline">
                        {p.name}
                      </a>
                      <ConfidenceTag level={p.confidence} />
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Remove ${p.name}`}
                        title={`Remove ${p.name}`}
                        onClick={() => setSelection(selected.filter(s => s !== p.id))}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!includeLow && lowPicked.length > 0 && (
              <StatusAlert kind="warning" title="Left out of the table:">
                {lowPicked.map(l => l.name).join(', ')}. These are low confidence. Tick “Include low-confidence cards”
                to show them.
              </StatusAlert>
            )}
          </section>
        </CardContent>
      </Card>

      <p role="status" className="text-sm font-medium">
        {index === null
          ? 'Loading cards…'
          : columns.length < MIN_COMPARE
            ? `Pick at least ${MIN_COMPARE} cards to see the comparison.`
            : ready
              ? `Comparing ${columns.length} cards across ${attributes.length} attributes.`
              : 'Loading card details…'}
      </p>

      {columns.length >= MIN_COMPARE && ready && (
        <section aria-labelledby={`${id}-table`} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id={`${id}-table`} className="text-2xl font-bold tracking-tight">
              Side by side
            </h2>
            <div className="flex items-center gap-2">
              <Checkbox id={`${id}-diff`} checked={onlyDiff} onCheckedChange={v => setOnlyDiff(v === true)} />
              <Label htmlFor={`${id}-diff`} className="font-normal">
                Show only rows where the cards differ
              </Label>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Rows that differ carry a “Differs” label and a side bar. “Best” marks the better number where one is better.
          </p>
          <div className="relative max-h-[80vh] w-full overflow-auto rounded-xl border">
            <table className="w-full caption-bottom text-sm">
              <caption className="py-3 text-sm text-muted-foreground">Card comparison</caption>
              <thead className="sticky top-0 z-10 bg-background">
                <tr className="border-b">
                  <th scope="col" className="h-10 min-w-40 px-3 text-left font-medium">
                    Attribute
                  </th>
                  {columns.map(c => (
                    <th scope="col" key={c.id} className="h-10 min-w-40 px-3 text-left font-medium">
                      <a href={cardPath(c.id)} className="hover:underline">
                        {c.name}
                      </a>
                    </th>
                  ))}
                </tr>
              </thead>
              {groups.map(({ group, attrs }) => {
                const rows = attrs
                  .map(a => ({ a, values: valuesFor(a.key) }))
                  .map(r => ({ ...r, diff: diffRow(r.values, r.a.better) }))
                  .filter(r => !onlyDiff || r.diff.differs);
                if (rows.length === 0) return null;
                return (
                  <tbody key={group}>
                    <tr className="border-b bg-muted">
                      <th scope="colgroup" colSpan={columns.length + 1} className="px-3 py-2 text-left font-semibold">
                        {GROUP_LABEL[group] ?? group}
                      </th>
                    </tr>
                    {rows.map(({ a, values, diff }) => (
                      <tr key={a.key} className="border-b transition-colors hover:bg-muted/50">
                        <th
                          scope="row"
                          className={cn(
                            'border-l-4 px-3 py-2 text-left align-top font-medium',
                            diff.differs ? 'border-l-amber-500' : 'border-l-transparent',
                          )}
                        >
                          {a.label}
                          {diff.differs && (
                            <Badge variant="outline" className="ml-2">
                              Differs
                            </Badge>
                          )}
                        </th>
                        {values.map((v, i) => (
                          <td
                            key={columns[i]?.id ?? i}
                            data-label={columns[i]?.name}
                            className={cn('px-3 py-2 align-top wrap-anywhere', diff.best.includes(i) && 'font-semibold')}
                          >
                            {formatAttributeValue(a, v)}
                            {diff.best.includes(i) && (
                              <Badge variant="secondary" className="ml-2">
                                Best
                              </Badge>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
