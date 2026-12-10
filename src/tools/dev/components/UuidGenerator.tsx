import { Button } from '@/components/ui/button';
import { useId, useMemo, useState } from 'react';
import { inspectUuid, uuidV4, uuidV7 } from '../lib/uuid';
import { Alert, Checkbox, OutputBlock, SelectField, TextInput } from './ui';

type Version = 'v4' | 'v7';

export default function UuidGenerator() {
  const id = useId();
  const [version, setVersion] = useState<Version>('v4');
  const [count, setCount] = useState('5');
  const [upper, setUpper] = useState(false);
  const [list, setList] = useState<string[]>([]);
  const [countError, setCountError] = useState<string | null>(null);
  const [check, setCheck] = useState('');
  const info = useMemo(() => (check.trim() === '' ? null : inspectUuid(check)), [check]);

  function generate() {
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 1000) {
      setCountError('Enter a whole number from 1 to 1000.');
      return;
    }
    setCountError(null);
    const make = version === 'v4' ? () => uuidV4() : () => uuidV7();
    setList(Array.from({ length: n }, make));
  }

  const output = list.map(u => (upper ? u.toUpperCase() : u)).join('\n');

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4" aria-labelledby={`${id}-gen`}>
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-gen`}>Generate</h2>
        <SelectField
          id={`${id}-version`}
          label="Version"
          value={version}
          onChange={setVersion}
          options={[
            { value: 'v4', label: 'Version 4 (random)' },
            { value: 'v7', label: 'Version 7 (sorted by time)' },
          ]}
        />
        <div className="grid gap-2">
          <TextInput
            id={`${id}-count`}
            label="How many (1 to 1000)"
            value={count}
            onChange={setCount}
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
          />
          {countError && (
            <p className="text-sm font-medium text-destructive" role="alert">
              <span aria-hidden="true">!</span> {countError}
            </p>
          )}
        </div>
        <Checkbox id={`${id}-upper`} label="Upper case" checked={upper} onChange={setUpper} />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={generate}>
            Generate
          </Button>
        </div>
        {output && <OutputBlock id={`${id}-out`} label="UUIDs" value={output} filename="uuids.txt" />}
      </section>
      <section className="flex flex-col gap-4" aria-labelledby={`${id}-check`}>
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-check`}>Check a UUID</h2>
        <TextInput id={`${id}-in`} label="UUID" value={check} onChange={setCheck} mono />
        {info && !info.ok && (
          <Alert kind="error" label="Not valid.">
            {info.message}
          </Alert>
        )}
        {info?.ok && (
          <Alert kind="success" label="Valid UUID.">
            {info.label}. Variant: {info.variant}.
            {info.timestampMs !== null && ` Created at ${new Date(info.timestampMs).toISOString()}.`}
          </Alert>
        )}
      </section>
    </div>
  );
}
