// One React island renders every finance calculator from its config in ./calculators.ts.
// Inputs stay on the device; they are mirrored into the URL hash so a result can be shared.
import { useEffect, useMemo, useState } from 'react';
import { defaultRaw, getCalculator, parseValues, type CalculatorConfig, type Field } from './calculators';
import { readHashParams, writeHashParams } from './format';

interface Props {
  readonly slug: string;
}

export default function FinanceTool({ slug }: Props) {
  const config = getCalculator(slug);
  if (!config) {
    return (
      <div className="alert alert--error">
        <span className="alert__icon" aria-hidden="true">
          !
        </span>
        <div className="alert__body">
          <p className="alert__label">Error</p>
          <p>This calculator could not be loaded.</p>
        </div>
      </div>
    );
  }
  return <Calculator config={config} />;
}

function Calculator({ config }: { readonly config: CalculatorConfig }) {
  const [raw, setRaw] = useState<Record<string, string>>(() => defaultRaw(config));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const fromHash = readHashParams();
    setRaw(prev => {
      const next = { ...prev };
      for (const f of config.fields) {
        const value = fromHash[f.name];
        if (typeof value === 'string') next[f.name] = value;
      }
      return next;
    });
    setLoaded(true);
  }, [config]);

  useEffect(() => {
    if (loaded) writeHashParams(raw);
  }, [raw, loaded]);

  const { values, errors } = useMemo(() => parseValues(config, raw), [config, raw]);
  const output = useMemo(() => (errors.length === 0 ? config.compute(values) : null), [config, values, errors]);
  const errorFor = new Map(errors.map(e => [e.name, e.message]));
  const idFor = (name: string): string => `${config.slug}-${name}`;
  const update = (name: string, value: string): void => setRaw(prev => ({ ...prev, [name]: value }));

  return (
    <div className="stack">
      <form noValidate onSubmit={e => e.preventDefault()} aria-labelledby={`${config.slug}-inputs`}>
        <h2 id={`${config.slug}-inputs`}>Your numbers</h2>
        {config.fields.map(field => (
          <FieldControl
            key={field.name}
            field={field}
            id={idFor(field.name)}
            value={raw[field.name] ?? ''}
            error={errorFor.get(field.name)}
            onChange={value => update(field.name, value)}
          />
        ))}
        <div className="cluster">
          <button type="button" className="btn btn--secondary" onClick={() => setRaw(defaultRaw(config))}>
            Reset to example values
          </button>
        </div>
      </form>

      <section aria-labelledby={`${config.slug}-results`}>
        <h2 id={`${config.slug}-results`}>Results</h2>
        {errors.length > 0 && (
          <div className="error-summary">
            <h3>Fix {errors.length === 1 ? 'this entry' : `these ${errors.length} entries`} to see results</h3>
            <ul>
              {errors.map(e => (
                <li key={e.name}>
                  <a href={`#${idFor(e.name)}`}>
                    {e.label}: {e.message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {output?.error && (
          <div className="alert alert--error">
            <span className="alert__icon" aria-hidden="true">
              !
            </span>
            <div className="alert__body">
              <p className="alert__label">Check your entries</p>
              <p>{output.error}</p>
            </div>
          </div>
        )}
        {output && !output.error && (
          <>
            <dl className="card" aria-live="polite">
              {output.summary.map(item => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
            {output.notes && output.notes.length > 0 && (
              <ul>
                {output.notes.map(note => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            {output.tables?.map(table => (
              <details key={table.caption}>
                <summary>{table.caption}</summary>
                <table className="table">
                  <caption>{table.caption}</caption>
                  <thead>
                    <tr>
                      {table.columns.map(col => (
                        <th key={col} scope="col">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) =>
                          j === 0 ? (
                            <th key={j} scope="row" data-label={table.columns[j]}>
                              {cell}
                            </th>
                          ) : (
                            <td key={j} data-label={table.columns[j]}>
                              {cell}
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            ))}
          </>
        )}
      </section>
    </div>
  );
}

interface FieldControlProps {
  readonly field: Field;
  readonly id: string;
  readonly value: string;
  readonly error: string | undefined;
  readonly onChange: (value: string) => void;
}

function FieldControl({ field, id, value, error, onChange }: FieldControlProps) {
  const hintId = field.hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const hint = field.hint ? (
    <p className="hint" id={hintId}>
      {field.hint}
    </p>
  ) : null;
  const errorText = error ? (
    <p className="error-text" id={errorId}>
      <span className="icon" aria-hidden="true">
        !
      </span>
      <span>Error: {error}</span>
    </p>
  ) : null;

  if (field.kind === 'checkbox') {
    return (
      <div className="field">
        <div className="choice">
          <input
            type="checkbox"
            id={id}
            checked={value === '1'}
            aria-describedby={describedBy}
            onChange={e => onChange(e.target.checked ? '1' : '0')}
          />
          <label htmlFor={id}>{field.label}</label>
        </div>
        {hint}
      </div>
    );
  }

  return (
    <div className={error ? 'field field--error' : 'field'}>
      <label htmlFor={id}>{field.label}</label>
      {hint}
      {errorText}
      {field.kind === 'select' ? (
        <select
          className="select"
          id={id}
          value={value}
          aria-describedby={describedBy}
          onChange={e => onChange(e.target.value)}
        >
          {field.options.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : field.kind === 'textarea' ? (
        <textarea
          className="textarea"
          id={id}
          value={value}
          rows={6}
          spellCheck={false}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          onChange={e => onChange(e.target.value)}
        />
      ) : (
        <input
          className="input"
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          onChange={e => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
