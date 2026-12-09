import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes } from './browser';
import { mergePdfBytes } from './pdf-ops';
import { describeFileError, formatBytes, moveItem } from './pdf-utils';

interface QueuedPdf {
  readonly id: string;
  readonly file: File;
}

export default function MergePdfTool() {
  const inputId = useId();
  const [items, setItems] = useState<QueuedPdf[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  function handleAdd(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;
    setError(null);
    setStatus(null);
    setItems(prev => [
      ...prev,
      ...selected.map((file, index) => ({ id: `${file.name}-${file.size}-${Date.now()}-${index}`, file })),
    ]);
    event.target.value = '';
  }

  function handleMove(from: number, to: number) {
    setItems(prev => moveItem(prev, from, to));
  }

  function handleRemove(index: number) {
    setItems(prev => prev.filter((_, i) => i !== index));
  }

  async function handleMerge() {
    if (items.length < 2) {
      setError('Add at least two PDF files to merge.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus('Reading PDF files in your browser...');
    try {
      const buffers: Uint8Array[] = [];
      for (const item of items) {
        try {
          buffers.push(new Uint8Array(await item.file.arrayBuffer()));
        } catch (err) {
          throw new Error(describeFileError(err, item.file.name));
        }
      }
      setStatus('Joining pages...');
      const merged = await mergePdfBytes(buffers);
      downloadBytes(merged, 'merged.pdf', 'application/pdf');
      setStatus(`Done. Saved merged.pdf (${formatBytes(merged.byteLength)}).`);
    } catch (err) {
      setError(describeFileError(err));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor={inputId}>Choose PDF files</label>
        <input
          id={inputId}
          type="file"
          className="file-input"
          accept="application/pdf,.pdf"
          multiple
          onChange={handleAdd}
        />
        <p className="hint">You can pick several files at once, or add more in steps.</p>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not merge. </span>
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

      {items.length > 0 && (
        <div className="stack">
          <h2>Order of files ({items.length})</h2>
          <ol className="file-list">
            {items.map((item, index) => (
              <li key={item.id} className="file-list__item">
                <div className="file-list__meta">
                  <div className="file-list__name">
                    {index + 1}. {item.file.name}
                  </div>
                  <div className="file-list__detail">{formatBytes(item.file.size)}</div>
                </div>
                <div className="cluster">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={index === 0 || busy}
                    onClick={() => handleMove(index, index - 1)}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={index === items.length - 1 || busy}
                    onClick={() => handleMove(index, index + 1)}
                  >
                    Move down
                  </button>
                  <button type="button" className="btn btn--danger" disabled={busy} onClick={() => handleRemove(index)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <div className="cluster">
            <button type="button" className="btn" disabled={busy || items.length < 2} onClick={handleMerge}>
              {busy ? 'Merging...' : `Merge ${items.length} PDFs`}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              disabled={busy}
              onClick={() => {
                setItems([]);
                setError(null);
                setStatus(null);
              }}
            >
              Clear list
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
