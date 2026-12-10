import { Button } from '@/components/ui/button';
import { tableClass, tableWrapClass } from '@/lib/ui-classes';
import { useId, useState } from 'react';
import {
  describeTimestamp,
  IST_OFFSET_MINUTES,
  parseTimestampInput,
  wallTimeToMs,
  type TimestampRow,
  type TimestampUnit,
} from '../lib/timestamp';
import { Alert, CopyButton, SelectField, TextInput } from './ui';

function RowsTable({ caption, rows }: { caption: string; rows: readonly TimestampRow[] }) {
  return (
    <div className={tableWrapClass}>
<table className={tableClass}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Format</th>
          <th scope="col">Value</th>
          <th scope="col">Copy</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.label}>
            <th scope="row" data-label="Format">
              {row.label}
            </th>
            <td data-label="Value" className="font-mono wrap-anywhere">
              {row.value}
            </td>
            <td data-label="Copy">
              <CopyButton text={row.value} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
</div>
  );
}

export default function TimestampConverter() {
  const id = useId();
  const [input, setInput] = useState('');
  const [unit, setUnit] = useState<TimestampUnit>('auto');
  const [rows, setRows] = useState<TimestampRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [wall, setWall] = useState('');
  const [zone, setZone] = useState<'ist' | 'utc'>('ist');
  const [back, setBack] = useState<TimestampRow[] | null>(null);

  function convert(text = input) {
    const parsed = parseTimestampInput(text, unit);
    if (!parsed.ok) {
      setRows(null);
      setError(parsed.message);
      return;
    }
    setError(null);
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setRows([{ label: 'Read as', value: parsed.detected }, ...describeTimestamp(parsed.ms, Date.now(), localZone)]);
  }

  function convertBack() {
    const ms = wallTimeToMs(wall, zone === 'ist' ? IST_OFFSET_MINUTES : 0);
    setBack(
      ms === null
        ? null
        : [
            { label: 'Unix seconds', value: String(Math.floor(ms / 1000)) },
            { label: 'Unix milliseconds', value: String(ms) },
            { label: 'ISO 8601 (UTC)', value: new Date(ms).toISOString() },
          ],
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4" aria-labelledby={`${id}-a`}>
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-a`}>Timestamp to date</h2>
        <TextInput
          id={`${id}-in`}
          label="Unix timestamp or date"
          hint="For example 1735689600, 1735689600000 or 2025-01-01T00:00:00Z."
          value={input}
          onChange={setInput}
          mono
        />
        <SelectField
          id={`${id}-unit`}
          label="Unit"
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'auto', label: 'Detect (11 or more digits means milliseconds)' },
            { value: 's', label: 'Seconds' },
            { value: 'ms', label: 'Milliseconds' },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => convert()}>
            Convert
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const now = String(Math.floor(Date.now() / 1000));
              setInput(now);
              convert(now);
            }}
          >
            Use the current time
          </Button>
        </div>
        {error && (
          <Alert kind="error" label="Cannot convert.">
            {error}
          </Alert>
        )}
        {rows && <RowsTable caption="Converted date and time" rows={rows} />}
      </section>
      <section className="flex flex-col gap-4" aria-labelledby={`${id}-b`}>
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-b`}>Date to timestamp</h2>
        <TextInput id={`${id}-wall`} label="Date and time" value={wall} onChange={setWall} type="datetime-local" />
        <SelectField
          id={`${id}-zone`}
          label="Time zone of this date"
          value={zone}
          onChange={setZone}
          options={[
            { value: 'ist', label: 'India (IST, UTC+05:30)' },
            { value: 'utc', label: 'UTC' },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={convertBack}>
            Get timestamp
          </Button>
        </div>
        {back === null && wall !== '' && <p className="text-sm text-muted-foreground">Pick a full date and time, then press Get timestamp.</p>}
        {back && <RowsTable caption="Timestamp" rows={back} />}
      </section>
    </div>
  );
}
