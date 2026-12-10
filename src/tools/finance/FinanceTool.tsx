// One React island renders every finance calculator from its config in ./calculators.ts.
// Inputs stay on the device; they are mirrored into the URL hash so a result can be shared.
import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { StatusAlert } from '@/components/StatusAlert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { defaultRaw, getCalculator, parseValues, type CalculatorConfig, type Field } from './calculators';
import { readHashParams, writeHashParams } from './format';

interface Props {
  readonly slug: string;
}

export default function FinanceTool({ slug }: Props) {
  const config = getCalculator(slug);
  if (!config) {
    return <StatusAlert kind="error" title="Error">This calculator could not be loaded.</StatusAlert>;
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
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={`${config.slug}-inputs`} className="text-lg font-semibold tracking-tight">
              Your numbers
            </h2>
          </CardTitle>
          <CardDescription>Results update as you type.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={e => e.preventDefault()}
            aria-labelledby={`${config.slug}-inputs`}
            className="flex flex-col gap-5"
          >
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
            <div>
              <Button type="button" variant="outline" onClick={() => setRaw(defaultRaw(config))}>
                <RotateCcw aria-hidden="true" />
                Reset to example values
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <section aria-labelledby={`${config.slug}-results`} className="flex min-w-0 flex-col gap-4">
        <h2 id={`${config.slug}-results`} className="text-lg font-semibold tracking-tight">
          Results
        </h2>
        {errors.length > 0 && (
          <StatusAlert
            kind="error"
            title={`Fix ${errors.length === 1 ? 'this entry' : `these ${errors.length} entries`} to see results`}
          >
            <ul className="mt-1 list-disc pl-5">
              {errors.map(e => (
                <li key={e.name}>
                  <a href={`#${idFor(e.name)}`}>
                    {e.label}: {e.message}
                  </a>
                </li>
              ))}
            </ul>
          </StatusAlert>
        )}
        {output?.error && (
          <StatusAlert kind="error" title="Check your entries">
            {output.error}
          </StatusAlert>
        )}
        {output && !output.error && (
          <>
            <dl className="grid gap-3 sm:grid-cols-2" aria-live="polite">
              {output.summary.map((item, i) => (
                <div
                  key={item.label}
                  className={
                    i === 0
                      ? 'rounded-xl border bg-primary p-4 text-primary-foreground shadow-xs sm:col-span-2'
                      : 'rounded-xl border bg-card p-4 text-card-foreground shadow-xs'
                  }
                >
                  <dt className={i === 0 ? 'text-sm' : 'text-sm text-muted-foreground'}>{item.label}</dt>
                  <dd className={i === 0 ? 'mt-1 text-3xl font-bold tracking-tight' : 'mt-1 text-xl font-semibold'}>
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
            {output.notes && output.notes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {output.notes.map(note => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            {output.tables?.map(table => (
              <details key={table.caption} className="group rounded-xl border bg-card text-card-foreground shadow-xs">
                <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  {table.caption}
                </summary>
                <div className="border-t px-2 pb-2">
                  <Table>
                    <TableCaption>{table.caption}</TableCaption>
                    <TableHeader>
                      <TableRow>
                        {table.columns.map(col => (
                          <TableHead key={col} scope="col">
                            {col}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {table.rows.map((row, i) => (
                        <TableRow key={i}>
                          {row.map((cell, j) =>
                            j === 0 ? (
                              <TableHead key={j} scope="row" data-label={table.columns[j]}>
                                {cell}
                              </TableHead>
                            ) : (
                              <TableCell key={j} data-label={table.columns[j]}>
                                {cell}
                              </TableCell>
                            ),
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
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
    <p className="text-sm text-muted-foreground" id={hintId}>
      {field.hint}
    </p>
  ) : null;
  const errorText = error ? (
    <p className="text-sm font-medium text-destructive" id={errorId}>
      Error: {error}
    </p>
  ) : null;

  if (field.kind === 'checkbox') {
    return (
      <div className="grid gap-1.5">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-primary"
            id={id}
            checked={value === '1'}
            aria-describedby={describedBy}
            onChange={e => onChange(e.target.checked ? '1' : '0')}
          />
          <Label htmlFor={id} className="font-normal">
            {field.label}
          </Label>
        </div>
        {hint}
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{field.label}</Label>
      {hint}
      {errorText}
      {field.kind === 'select' ? (
        <NativeSelect
          className="w-full"
          id={id}
          value={value}
          aria-describedby={describedBy}
          onChange={e => onChange(e.target.value)}
        >
          {field.options.map(o => (
            <NativeSelectOption key={o.value} value={o.value}>
              {o.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : field.kind === 'textarea' ? (
        <Textarea
          className="field-sizing-fixed font-mono"
          id={id}
          value={value}
          rows={6}
          spellCheck={false}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          onChange={e => onChange(e.target.value)}
        />
      ) : (
        <Input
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
