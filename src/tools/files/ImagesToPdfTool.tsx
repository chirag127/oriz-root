import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes, encodeImageOnCanvas } from './browser';
import { decodeImageFile } from './browser';
import { imagesToPdfBytes, type PdfImageInput, type PdfPageSizeMode } from './pdf-ops';
import { describeFileError, formatBytes, moveItem } from './pdf-utils';

interface QueuedImage {
  readonly id: string;
  readonly file: File;
}

async function toPdfImageInput(file: File): Promise<PdfImageInput> {
  if (file.type === 'image/png') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), format: 'png' };
  }
  if (file.type === 'image/jpeg') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), format: 'jpeg' };
  }
  // Convert WebP, GIF, BMP and other browser-decoded images to JPEG so pdf-lib can embed them.
  const decoded = await decodeImageFile(file);
  const { width, height } = decoded;
  decoded.close();
  const blob = await encodeImageOnCanvas(file, width, height, 'image/jpeg', 0.92);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), format: 'jpeg' };
}

export default function ImagesToPdfTool() {
  const inputId = useId();
  const pageModeId = useId();
  const [items, setItems] = useState<QueuedImage[]>([]);
  const [pageMode, setPageMode] = useState<PdfPageSizeMode>('a4-portrait');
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

  async function handleBuild() {
    if (items.length === 0) {
      setError('Add at least one image first.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus('Preparing images in your browser...');
    try {
      const prepared: PdfImageInput[] = [];
      for (const item of items) {
        try {
          prepared.push(await toPdfImageInput(item.file));
        } catch (err) {
          throw new Error(describeFileError(err, item.file.name));
        }
      }
      setStatus('Building PDF...');
      const pdfBytes = await imagesToPdfBytes(prepared, pageMode);
      downloadBytes(pdfBytes, 'images.pdf', 'application/pdf');
      setStatus(
        `Done. Saved images.pdf (${items.length} page${items.length === 1 ? '' : 's'}, ${formatBytes(pdfBytes.byteLength)}).`,
      );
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
        <label htmlFor={inputId}>Choose images</label>
        <input
          id={inputId}
          type="file"
          className="file-input"
          accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/*"
          multiple
          onChange={handleAdd}
        />
        <p className="hint">Supports JPEG, PNG, WebP and other images your browser can display.</p>
      </div>

      <div className="field">
        <label htmlFor={pageModeId}>Page size</label>
        <select
          id={pageModeId}
          className="input"
          value={pageMode}
          onChange={e => setPageMode(e.target.value as PdfPageSizeMode)}
        >
          <option value="a4-portrait">A4 portrait (210 x 297 mm, centred with margin)</option>
          <option value="a4-landscape">A4 landscape (297 x 210 mm, centred with margin)</option>
          <option value="fit-image">Match each image size (no margin)</option>
        </select>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not build PDF. </span>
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
          <h2>Page order ({items.length})</h2>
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
                    onClick={() => setItems(prev => moveItem(prev, index, index - 1))}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={index === items.length - 1 || busy}
                    onClick={() => setItems(prev => moveItem(prev, index, index + 1))}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={busy}
                    onClick={() => setItems(prev => prev.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <div className="cluster">
            <button type="button" className="btn" disabled={busy} onClick={handleBuild}>
              {busy ? 'Creating PDF...' : `Create PDF (${items.length} ${items.length === 1 ? 'page' : 'pages'})`}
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
