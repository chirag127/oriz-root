import { Button } from '@/components/ui/button';
import { tableClass, tableWrapClass } from '@/lib/ui-classes';
import { useId, useState, type ReactNode } from 'react';
import { runRegexTest, type RegexTestResult } from '../lib/regex';
import { Alert, Checkbox, OutputBlock, TextArea, TextInput } from './ui';

const FLAGS = [
  { flag: 'g', label: 'g: find all matches' },
  { flag: 'i', label: 'i: ignore case' },
  { flag: 'm', label: 'm: ^ and $ match at each line' },
  { flag: 's', label: 's: dot matches new lines' },
  { flag: 'u', label: 'u: Unicode' },
  { flag: 'y', label: 'y: sticky' },
] as const;

function highlight(text: string, result: RegexTestResult): ReactNode[] {
  if (!result.ok) return [text];
  const parts: ReactNode[] = [];
  let last = 0;
  result.matches.forEach((m, idx) => {
    if (m.match.length === 0 || m.index < last) return;
    parts.push(text.slice(last, m.index));
    parts.push(
      <mark key={idx} className="rounded-sm bg-yellow-200 px-0.5 text-neutral-950 dark:bg-yellow-300">
        {m.match}
      </mark>,
    );
    last = m.index + m.match.length;
  });
  parts.push(text.slice(last));
  return parts;
}

export default function RegexTester() {
  const id = useId();
  const [pattern, setPattern] = useState('(?<year>\\d{4})-(?<month>\\d{2})');
  const [flags, setFlags] = useState<Record<string, boolean>>({ g: true });
  const [sample, setSample] = useState('Filed on 2024-07 and revised on 2025-01.');
  const [replacement, setReplacement] = useState('$<month>/$<year>');
  const [useReplace, setUseReplace] = useState(false);
  const [result, setResult] = useState<RegexTestResult | null>(null);
  const [tested, setTested] = useState('');

  function run() {
    const flagText = FLAGS.filter(f => flags[f.flag])
      .map(f => f.flag)
      .join('');
    setTested(sample);
    setResult(runRegexTest(pattern, flagText, sample, useReplace ? replacement : undefined));
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={e => {
        e.preventDefault();
        run();
      }}
    >
      <TextInput id={`${id}-pattern`} label="Pattern (without slashes)" value={pattern} onChange={setPattern} mono />
      <fieldset className="grid min-w-0 gap-2">
        <legend className="mb-2 text-sm font-medium">Flags</legend>
        {FLAGS.map(f => (
          <Checkbox
            key={f.flag}
            id={`${id}-flag-${f.flag}`}
            label={f.label}
            checked={Boolean(flags[f.flag])}
            onChange={checked => setFlags(prev => ({ ...prev, [f.flag]: checked }))}
          />
        ))}
      </fieldset>
      <TextArea id={`${id}-sample`} label="Test text" value={sample} onChange={setSample} rows={8} />
      <Checkbox id={`${id}-use-replace`} label="Preview a replacement" checked={useReplace} onChange={setUseReplace} />
      {useReplace && (
        <TextInput
          id={`${id}-replace`}
          label="Replace with"
          hint="Use $1 for group 1, $<name> for a named group and $& for the whole match."
          value={replacement}
          onChange={setReplacement}
          mono
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit">
          Test pattern
        </Button>
      </div>
      {result && !result.ok && (
        <Alert kind="error" label="Pattern error.">
          {result.message}
        </Alert>
      )}
      {result?.ok && (
        <>
          <Alert
            kind={result.matches.length > 0 ? 'success' : 'warning'}
            label={`${result.matches.length} match${result.matches.length === 1 ? '' : 'es'}.`}
          >
            {result.matches.length === 500 ? 'Only the first 500 matches are shown.' : ''}
          </Alert>
          <section className="flex flex-col gap-4" aria-labelledby={`${id}-hl`}>
            <h2 className="text-lg font-semibold tracking-tight" id={`${id}-hl`}>Matches in the text</h2>
            <p className="max-w-full overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-sm whitespace-pre-wrap wrap-anywhere">{highlight(tested, result)}</p>
          </section>
          {result.matches.length > 0 && (
            <div className={tableWrapClass}>
<table className={tableClass}>
              <caption>Match details</caption>
              <thead>
                <tr>
                  <th scope="col">Number</th>
                  <th scope="col">Position</th>
                  <th scope="col">Match</th>
                  <th scope="col">Groups</th>
                </tr>
              </thead>
              <tbody>
                {result.matches.map((m, idx) => {
                  const named = Object.entries(m.namedGroups);
                  const groups = named.length
                    ? named.map(([k, v]) => `${k}: ${v ?? '(none)'}`)
                    : m.groups.map((g, gi) => `${gi + 1}: ${g ?? '(none)'}`);
                  return (
                    <tr key={idx}>
                      <td data-label="Number">{idx + 1}</td>
                      <td data-label="Position">{m.index}</td>
                      <td data-label="Match" className="font-mono wrap-anywhere">
                        {m.match === '' ? '(empty)' : m.match}
                      </td>
                      <td data-label="Groups" className="font-mono wrap-anywhere">
                        {groups.length ? groups.join(', ') : 'None'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
</div>
          )}
          {result.replaced !== null && (
            <OutputBlock id={`${id}-replaced`} label="Text after replacement" value={result.replaced} />
          )}
        </>
      )}
    </form>
  );
}
