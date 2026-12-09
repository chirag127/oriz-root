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
    <div className="dev-tool">
      <div className="dev-tool__grid dev-tool__grid--two">
        <TextArea id={`${id}-left`} label="Original text" value={left} onChange={setLeft} rows={12} />
        <TextArea id={`${id}-right`} label="Changed text" value={right} onChange={setRight} rows={12} />
      </div>
      <div>
        <Checkbox
          id={`${id}-ws`}
          label="Ignore spaces at the start and end of lines"
          checked={ignoreSpace}
          onChange={setIgnoreSpace}
        />
        <Checkbox id={`${id}-only`} label="Show only changed lines" checked={onlyChanges} onChange={setOnlyChanges} />
      </div>
      <div className="cluster">
        <button type="button" className="btn" onClick={() => setResult(diffLines(left, right, ignoreSpace))}>
          Compare
        </button>
      </div>
      {result && (
        <>
          <Alert
            kind={result.added + result.removed === 0 ? 'success' : 'info'}
            label={result.added + result.removed === 0 ? 'No differences.' : 'Differences found.'}
          >
            {result.added} added, {result.removed} removed, {result.unchanged} unchanged lines.
          </Alert>
          <section className="stack" aria-labelledby={`${id}-res`}>
            <h2 id={`${id}-res`}>Line by line</h2>
            <p className="hint">Lines marked + were added. Lines marked − were removed.</p>
            <ul className="dev-tool__diff" role="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {shown.map((line, idx) => (
                <li
                  key={idx}
                  className={`dev-tool__diff-line${line.kind === 'add' ? ' dev-tool__diff-line--add' : line.kind === 'del' ? ' dev-tool__diff-line--del' : ''}`}
                >
                  <span
                    className={`dev-tool__diff-marker${line.kind === 'add' ? ' dev-tool__diff-marker--add' : line.kind === 'del' ? ' dev-tool__diff-marker--del' : ''}`}
                    aria-hidden="true"
                  >
                    {line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ' '}
                  </span>
                  <span className="visually-hidden">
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
