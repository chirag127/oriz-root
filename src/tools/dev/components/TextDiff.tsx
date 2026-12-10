import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useId, useState } from 'react';
import { diffLines, type DiffResult } from '../lib/diff';
import { Alert, Checkbox, CopyButton, TextArea } from './ui';

export default function TextDiff() {
  const id = useId();
  const [left, setLeft] = useState('Name: Asha\nCity: Pune\nPlan: Free');
  const [right, setRight] = useState('Name: Asha\nCity: Bhubaneswar\nPlan: Free\nNewsletter: yes');
  const [ignoreSpace, setIgnoreSpace] = useState(false);
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [result, setResult] = useState<DiffResult | null>(null);

  const shown = result ? result.lines.filter(line => !onlyChanges || line.kind !== 'equal') : [];
  const asText = shown.map(l => `${l.kind === 'add' ? '+' : l.kind === 'del' ? '-' : ' '} ${l.text}`).join('\n');

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <TextArea id={`${id}-left`} label="Original text" value={left} onChange={setLeft} rows={12} />
        <TextArea id={`${id}-right`} label="Changed text" value={right} onChange={setRight} rows={12} />
      </div>
      <div className="flex flex-col gap-3">
        <Checkbox
          id={`${id}-ws`}
          label="Ignore spaces at the start and end of lines"
          checked={ignoreSpace}
          onChange={setIgnoreSpace}
        />
        <Checkbox id={`${id}-only`} label="Show only changed lines" checked={onlyChanges} onChange={setOnlyChanges} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => setResult(diffLines(left, right, ignoreSpace))}>
          Compare
        </Button>
      </div>
      {result && (
        <>
          <Alert
            kind={result.added + result.removed === 0 ? 'success' : 'info'}
            label={result.added + result.removed === 0 ? 'No differences.' : 'Differences found.'}
          >
            {result.added} added, {result.removed} removed, {result.unchanged} unchanged lines.
          </Alert>
          <section className="flex flex-col gap-4" aria-labelledby={`${id}-res`}>
            <h2 className="text-lg font-semibold tracking-tight" id={`${id}-res`}>Line by line</h2>
            <p className="text-sm text-muted-foreground">Lines marked + were added. Lines marked − were removed.</p>
            <ul className="overflow-x-auto rounded-lg border font-mono text-sm" role="list">
              {shown.map((line, idx) => (
                <li
                  key={idx}
                  className={cn(
                    'flex gap-2 border-b border-l-4 border-l-transparent px-2 py-1 whitespace-pre-wrap wrap-anywhere last:border-b-0',
                    line.kind === 'add' && 'border-l-emerald-600 bg-emerald-50 dark:bg-emerald-950/40',
                    line.kind === 'del' && 'border-l-red-600 bg-red-50 dark:bg-red-950/40',
                  )}
                >
                  <span
                    className={cn(
                      'min-w-[1.5ch] flex-none font-bold',
                      line.kind === 'add' && 'text-emerald-800 dark:text-emerald-300',
                      line.kind === 'del' && 'text-red-800 dark:text-red-300',
                    )}
                    aria-hidden="true"
                  >
                    {line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ' '}
                  </span>
                  <span className="sr-only">
                    {line.kind === 'add' ? 'Added: ' : line.kind === 'del' ? 'Removed: ' : 'Same: '}
                  </span>
                  <span>{line.text === '' ? ' ' : line.text}</span>
                </li>
              ))}
            </ul>
            <CopyButton text={asText} label="Copy result as text" />
          </section>
        </>
      )}
    </div>
  );
}
