import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes } from './browser';
import { getPdfPageCount, splitPdfBytes } from './pdf-ops';
import {
  describeFileError,
  formatBytes,
  groupFileName,
  parsePageRanges,
  splitEveryN,
  splitEveryPage,
} from './pdf-utils';

type SplitMode = 'every-page' | 'ranges' | 'every-n';

interface SplitOutput {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly pages: readonly number[];
}

export default function SplitPdfTool() {
  const fileId = useId();
  const rangeId = useId();
  const chunkId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangeText, setRangeText] = useState('1-2, 3-');
  const [chunkSize, setChunkSize] = useState('2');
  const [outputs, setOutputs] = useState<SplitOutput[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setOutputs([]);
    setError(null);
    setStatus(null);
    setFile(picked);
    setBytes(null);
    setPageCount(null);
    if (!picked) return;
    setBusy(true);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const count = await getPdfPageCount(data);
      setBytes(data);
      setPageCount(count);
      setRangeText(count > 1 ? `1-${Math.ceil(count / 2)}, ${Math.ceil(count / 2) + 1}-${count}` : '1');
      setStatus(`Loaded ${picked.name} (${count} page${count === 1 ? '' : 's'}, ${formatBytes(picked.size)}).`);
    } catch (err) {
      setError(describeFileError(err, picked.name));
    } finally {
      setBusy(false);
    }
  }

  async function handleSplit() {
    if (!file || !bytes || pageCount === null) {
      setError('Choose a PDF file first.');
      return;
    }
    setError(null);
    setOutputs([]);

    let groups: number[][];
    if (mode === 'every-page') {
      groups = splitEveryPage(pageCount);
    } else if (mode === 'every-n') {
      const n = Number(chunkSize.trim());
      if (!Number.isInteger(n) || n < 1) {
        setError('Pages per file must be a whole number of 1 or more.');
        return;
      }
      groups = splitEveryN(pageCount, n);
    } else {
      const parsed = parsePageRanges(rangeText, pageCount);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      groups = parsed.groups;
    }

    setBusy(true);
    setStatus('Splitting PDF in your browser...');
    try {
      const results = await splitPdfBytes(bytes, groups);
      const created: SplitOutput[] = results.map((outBytes, idx) => {
        const pages = groups[idx] ?? [];
        return { name: groupFileName(file.name, pages), bytes: outBytes, pages };
      });
      setOutputs(created);
      setStatus(`Created ${created.length} PDF file${created.length === 1 ? '' : 's'}. Download each below.`);
    } catch (err) {
      setError(describeFileError(err, file.name));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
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

      {pageCount !== null && (
        <fieldset className="field">
          <legend>How to split</legend>
          <div className="choice">
            <input
              id={`${fileId}-ranges`}
              type="radio"
              name="split-mode"
              checked={mode === 'ranges'}
              onChange={() => setMode('ranges')}
            />
            <label htmlFor={`${fileId}-ranges`}>Chosen page ranges (one file per comma-separated range)</label>
          </div>
          <div className="choice">
            <input
              id={`${fileId}-every-page`}
              type="radio"
              name="split-mode"
              checked={mode === 'every-page'}
              onChange={() => setMode('every-page')}
            />
            <label htmlFor={`${fileId}-every-page`}>Every page as its own PDF ({pageCount} files)</label>
          </div>
          <div className="choice">
            <input
              id={`${fileId}-every-n`}
              type="radio"
              name="split-mode"
              checked={mode === 'every-n'}
              onChange={() => setMode('every-n')}
            />
            <label htmlFor={`${fileId}-every-n`}>Fixed number of pages per file</label>
          </div>
        </fieldset>
      )}

      {pageCount !== null && mode === 'ranges' && (
        <div className="field">
          <label htmlFor={rangeId}>Page ranges</label>
          <input
            id={rangeId}
            type="text"
            className="input"
            value={rangeText}
            onChange={e => setRangeText(e.target.value)}
          />
          <p className="hint">Example: 1-3, 5, 8- (8- means page 8 to the end). This PDF has {pageCount} pages.</p>
        </div>
      )}

      {pageCount !== null && mode === 'every-n' && (
        <div className="field">
          <label htmlFor={chunkId}>Pages per file</label>
          <input
            id={chunkId}
            type="number"
            min={1}
            max={pageCount}
            className="input"
            value={chunkSize}
            onChange={e => setChunkSize(e.target.value)}
          />
        </div>
      )}

      {pageCount !== null && (
        <div className="cluster">
          <button type="button" className="btn" disabled={busy} onClick={handleSplit}>
            {busy ? 'Splitting...' : 'Split PDF'}
          </button>
        </div>
      )}

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not split. </span>
            {error}
          </div>
        </div>
      )}

      {status && (
        <div className="alert alert--success" role="status" aria-live="polite">
          <span className="alert__icon" aria-hidden="true">
            ✓
          </span>
          <div className="alert__body">
            <span className="alert__label">Status. </span>
            {status}
          </div>
        </div>
      )}

      {outputs.length > 0 && (
        <div className="stack">
          <h2>Split files</h2>
          <ul className="file-list">
            {outputs.map(out => (
              <li key={out.name} className="file-list__item">
                <div className="file-list__meta">
                  <div className="file-list__name">{out.name}</div>
                  <div className="file-list__detail">
                    Pages {out.pages[0]}
                    {out.pages.length > 1 ? `–${out.pages[out.pages.length - 1]}` : ''} ·{' '}
                    {formatBytes(out.bytes.byteLength)}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => downloadBytes(out.bytes, out.name, 'application/pdf')}
                >
                  Download
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
