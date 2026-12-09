import { useEffect, useId, useMemo, useState } from 'react';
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
    <div>
      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <p>
              <span className="alert__label">Could not load compare data.</span> {error}
            </p>
          </div>
        </div>
      )}

      <section aria-labelledby={`${id}-pick`} className="cmp-picker">
        <h2 id={`${id}-pick`}>Pick 2 to 4 cards</h2>
        <div className="choice">
          <input
            type="checkbox"
            id={`${id}-low`}
            checked={includeLow}
            onChange={e => setIncludeLow(e.target.checked)}
          />
          <label htmlFor={`${id}-low`}>Include low-confidence cards (not yet checked by a verifier)</label>
        </div>
        <div className="field">
          <label htmlFor={`${id}-q`}>Find a card by name or issuer</label>
          <input
            className="input"
            type="search"
            id={`${id}-q`}
            value={query}
            autoComplete="off"
            disabled={selected.length >= MAX_COMPARE}
            onChange={e => setQuery(e.target.value)}
          />
          <p className="hint">
            {selected.length >= MAX_COMPARE
              ? `You have picked the most cards (${MAX_COMPARE}). Remove one to add another.`
              : 'Matching cards appear below. Up to 20 are shown.'}
          </p>
        </div>
        {matches.length > 0 && (
          <ul className="cmp-picked" aria-label="Matching cards">
            {matches.map(m => (
              <li key={m.id}>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    setSelection([...selected, m.id]);
                    setQuery('');
                  }}
                >
                  Add {m.name}
                </button>
                <span>
                  {m.issuerName}, {TYPE_LABEL[m.type]}
                </span>
              </li>
            ))}
          </ul>
        )}
        {pickedItems.length > 0 && (
          <>
            <h3>Picked cards</h3>
            <ul className="cmp-picked">
              {pickedItems.map(p => (
                <li key={p.id}>
                  <a href={cardPath(p.id)}>{p.name}</a>
                  <ConfidenceTag level={p.confidence} />
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setSelection(selected.filter(s => s !== p.id))}
                  >
                    Remove {p.name}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {!includeLow && lowPicked.length > 0 && (
          <div className="alert alert--warning" role="status">
            <span className="alert__icon" aria-hidden="true">
              !
            </span>
            <div className="alert__body">
              <p>
                <span className="alert__label">Left out of the table:</span> {lowPicked.map(l => l.name).join(', ')}.
                These are low confidence. Tick “Include low-confidence cards” to show them.
              </p>
            </div>
          </div>
        )}
      </section>

      <p role="status">
        {index === null
          ? 'Loading cards…'
          : columns.length < MIN_COMPARE
            ? `Pick at least ${MIN_COMPARE} cards to see the comparison.`
            : ready
              ? `Comparing ${columns.length} cards across ${attributes.length} attributes.`
              : 'Loading card details…'}
      </p>

      {columns.length >= MIN_COMPARE && ready && (
        <section aria-labelledby={`${id}-table`}>
          <h2 id={`${id}-table`}>Side by side</h2>
          <div className="choice">
            <input type="checkbox" id={`${id}-diff`} checked={onlyDiff} onChange={e => setOnlyDiff(e.target.checked)} />
            <label htmlFor={`${id}-diff`}>Show only rows where the cards differ</label>
          </div>
          <p className="hint">
            Rows that differ carry a “Differs” label and a side bar. “Best” marks the better number where one is better.
          </p>
          <table className="table cards-table-wrap">
            <caption>Card comparison</caption>
            <thead>
              <tr>
                <th scope="col">Attribute</th>
                {columns.map(c => (
                  <th scope="col" key={c.id}>
                    <a href={cardPath(c.id)}>{c.name}</a>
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
                  <tr className="cmp-group">
                    <th scope="colgroup" colSpan={columns.length + 1}>
                      {GROUP_LABEL[group] ?? group}
                    </th>
                  </tr>
                  {rows.map(({ a, values, diff }) => (
                    <tr key={a.key} className={diff.differs ? 'cmp-row--diff' : undefined}>
                      <th scope="row">
                        {a.label}
                        {diff.differs && <span className="cmp-diff-label">Differs</span>}
                      </th>
                      {values.map((v, i) => (
                        <td
                          key={columns[i]?.id ?? i}
                          data-label={columns[i]?.name}
                          className={diff.best.includes(i) ? 'cmp-best' : undefined}
                        >
                          {formatAttributeValue(a, v)}
                          {diff.best.includes(i) && <span className="cmp-best-label">Best</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </section>
      )}
    </div>
  );
}
