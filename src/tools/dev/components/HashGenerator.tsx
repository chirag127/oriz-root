import { useEffect, useId, useState, type ChangeEvent } from 'react';
import { computeHashes, type HashBundle } from '../lib/hash';
import { Alert, CopyButton, PassFail, TextArea, TextInput } from './ui';

const ROWS: readonly { key: keyof HashBundle; label: string; weak: boolean }[] = [
  { key: 'md5', label: 'MD5', weak: true },
  { key: 'sha1', label: 'SHA-1', weak: true },
  { key: 'sha256', label: 'SHA-256', weak: false },
  { key: 'sha512', label: 'SHA-512', weak: false },
];

export default function HashGenerator() {
  const id = useId();
  const [text, setText] = useState('hello');
  const [fileName, setFileName] = useState<string | null>(null);
  const [hashes, setHashes] = useState<HashBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expected, setExpected] = useState('');

  useEffect(() => {
    if (fileName !== null) return;
    let cancelled = false;
    computeHashes(text)
      .then(result => {
        if (!cancelled) {
          setHashes(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Hashing is not available in this browser.');
      });
    return () => {
      cancelled = true;
    };
  }, [text, fileName]);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setHashes(await computeHashes(bytes));
      setFileName(file.name);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? `Could not read the file: ${err.message}` : 'Could not read the file.');
    }
  }

  const wanted = expected.trim().toLowerCase();
  const matched = hashes && wanted ? ROWS.find(row => hashes[row.key] === wanted) : undefined;

  return (
    <div className="dev-tool">
      <TextArea
        id={`${id}-text`}
        label="Text to hash"
        hint="Hashed as UTF-8 as you type."
        value={text}
        onChange={value => {
          setText(value);
          setFileName(null);
        }}
        rows={6}
      />
      <div className="field dev-tool__field">
        <label htmlFor={`${id}-file`}>Or choose a file</label>
        <p className="hint" id={`${id}-file-hint`}>
          The file is read inside this tab and never uploaded.
        </p>
        <input id={`${id}-file`} className="input" type="file" onChange={onFile} aria-describedby={`${id}-file-hint`} />
      </div>
      {error && (
        <Alert kind="error" label="Hashing failed.">
          {error}
        </Alert>
      )}
      {hashes && (
        <table className="table">
          <caption>{fileName ? `Hashes of ${fileName}` : 'Hashes of the text'}</caption>
          <thead>
            <tr>
              <th scope="col">Algorithm</th>
              <th scope="col">Hash (hex)</th>
              <th scope="col">Copy</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(row => (
              <tr key={row.key}>
                <th scope="row" data-label="Algorithm">
                  {row.label}
                  {row.weak && <span className="hint"> Not for security</span>}
                </th>
                <td data-label="Hash" className="dev-tool__mono">
                  {hashes[row.key]}
                </td>
                <td data-label="Copy">
                  <CopyButton text={hashes[row.key]} label={`Copy ${row.label}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <TextInput
        id={`${id}-expected`}
        label="Check against a published checksum (optional)"
        value={expected}
        onChange={setExpected}
        mono
      />
      {hashes && wanted && (
        <p>
          <PassFail
            pass={Boolean(matched)}
            passText={`Match: same as the ${matched?.label ?? ''} hash.`}
            failText="No match with any hash above."
          />
        </p>
      )}
    </div>
  );
}
