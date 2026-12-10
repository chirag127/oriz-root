import { Button } from '@/components/ui/button';
import { tableClass, tableWrapClass } from '@/lib/ui-classes';
import { useEffect, useId, useMemo, useState } from 'react';
import { describeCron, nextRuns, parseCron } from '../lib/cron';
import { Alert, SelectField, TextInput } from './ui';

const PRESETS = [
  { label: 'Every 15 minutes', value: '*/15 * * * *' },
  { label: 'Every day at 09:00', value: '0 9 * * *' },
  { label: 'Weekdays at 18:30', value: '30 18 * * 1-5' },
  { label: 'First of the month', value: '0 0 1 * *' },
];

export default function CronExplainer() {
  const id = useId();
  const [expr, setExpr] = useState('*/15 9-17 * * 1-5');
  const [zone, setZone] = useState<'ist' | 'utc'>('ist');
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), [expr, zone]);

  const parsed = useMemo(() => parseCron(expr), [expr]);
  const offset = zone === 'ist' ? 330 : 0;
  const runs = parsed.ok && now !== null ? nextRuns(parsed.schedule, new Date(now), 10, offset) : [];
  const fmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: zone === 'ist' ? 'Asia/Kolkata' : 'UTC',
    dateStyle: 'full',
    timeStyle: 'short',
  });

  return (
    <div className="flex flex-col gap-6">
      <TextInput
        id={`${id}-expr`}
        label="Cron expression"
        hint="Five fields: minute, hour, day of month, month, day of week. Shortcuts like @daily also work."
        value={expr}
        onChange={setExpr}
        mono
      />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Examples">
        {PRESETS.map(p => (
          <Button key={p.value} type="button" variant="outline" onClick={() => setExpr(p.value)}>
            {p.label}
          </Button>
        ))}
      </div>
      <SelectField
        id={`${id}-zone`}
        label="Server clock time zone"
        value={zone}
        onChange={setZone}
        options={[
          { value: 'ist', label: 'India (IST, UTC+05:30)' },
          { value: 'utc', label: 'UTC' },
        ]}
      />
      {!parsed.ok && (
        <Alert kind="error" label="Not a valid expression.">
          {parsed.message}
        </Alert>
      )}
      {parsed.ok && (
        <>
          <Alert kind="success" label="In plain English:">
            {describeCron(parsed.schedule)}
          </Alert>
          <div className={tableWrapClass}>
<table className={tableClass}>
            <caption>Fields</caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Written as</th>
                <th scope="col">Values</th>
              </tr>
            </thead>
            <tbody>
              {[
                parsed.schedule.minute,
                parsed.schedule.hour,
                parsed.schedule.dayOfMonth,
                parsed.schedule.month,
                parsed.schedule.dayOfWeek,
              ].map(f => (
                <tr key={f.name}>
                  <th scope="row" data-label="Field">
                    {f.name}
                  </th>
                  <td data-label="Written as" className="font-mono wrap-anywhere">
                    {f.source}
                  </td>
                  <td data-label="Values">{f.unrestricted && !f.source.includes('/') ? 'Any' : f.values.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
</div>
          <section className="flex flex-col gap-4" aria-labelledby={`${id}-runs`}>
            <h2 className="text-lg font-semibold tracking-tight" id={`${id}-runs`}>Next 10 runs</h2>
            {now !== null && runs.length === 0 && (
              <p>No run in the next 5 years. Check for a date that does not exist, such as 30 February.</p>
            )}
            <ol>
              {runs.map(run => (
                <li key={run.getTime()}>{fmt.format(run)}</li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
