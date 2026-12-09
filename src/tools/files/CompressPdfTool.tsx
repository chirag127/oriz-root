import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes } from './browser';
import { compressPdfLiteBytes } from './pdf-ops';
import { baseName, describeFileError, formatBytes, sizeChange } from './pdf-utils';

export default function CompressPdfTool() {
  const fileId = useId();
  const stripId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [result, setResult] = useState<{ name: string; bytes: Uint8Array; before: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setResult(null);
    setError(null);
  }

  async function handleCompress() {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const input = new Uint8Array(await file.arrayBuffer());
      const output = await compressPdfLiteBytes(input, { stripMetadata });
      setResult({ name: `${baseName(file.name)}-compressed.pdf`, bytes: output, before: input.byteLength });
    } catch (err) {
      setError(describeFileError(err, file.name));
    } finally {
      setBusy(false);
    }
  }

  const diff = result ? sizeChange(result.before, result.bytes.byteLength) : null;

  return (
    <div className="stack">
      <p>
        Lite compression copies every page into a fresh PDF with object streams enabled and optionally removes title,
        author and creator fields. It does not re-encode photos inside the PDF, so scanned PDFs may shrink only a
        little.
      </p>

      <div className="field">
        <label htmlFor={fileId}>Choose a PDF file</label>
        <input
          id={fileId}
          type="file"
          className="file-input"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
        />
      </div>

      <div className="choice">
        <input
          id={stripId}
          type="checkbox"
          checked={stripMetadata}
          onChange={e => setStripMetadata(e.target.checked)}
        />
        <label htmlFor={stripId}>Remove document info (title, author, subject, keywords, creator)</label>
      </div>

      <div className="cluster">
        <button type="button" className="btn" disabled={!file || busy} onClick={handleCompress}>
          {busy ? 'Compressing...' : 'Compress PDF'}
        </button>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not compress. </span>
            {error}
          </div>
        </div>
      )}

      {result && diff && (
        <div className="card stack" role="status" aria-live="polite">
          <h2>Result</h2>
          <p>
            Before: <strong>{formatBytes(result.before)}</strong> · After:{' '}
            <strong>{formatBytes(result.bytes.byteLength)}</strong>
            {diff.percent !== null &&
              (diff.savedBytes >= 0
                ? ` (${diff.percent}% smaller, saved ${formatBytes(diff.savedBytes)})`
                : ` (${Math.abs(diff.percent)}% larger; the original was already tightly packed)`)}
          </p>
          <div className="cluster">
            <button
              type="button"
              className="btn"
              onClick={() => downloadBytes(result.bytes, result.name, 'application/pdf')}
            >
              Download {result.name}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
