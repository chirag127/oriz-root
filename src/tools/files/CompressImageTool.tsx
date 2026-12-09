import { useId, useState, type ChangeEvent } from 'react';
import { downloadBlob } from './browser';
import { extensionFor, outputImageName, parsePositiveInt } from './image-utils';
import { describeFileError, formatBytes, sizeChange } from './pdf-utils';

interface CompressedResult {
  readonly id: string;
  readonly outputName: string;
  readonly beforeBytes: number;
  readonly blob: Blob;
}

export default function CompressImageTool() {
  const inputId = useId();
  const maxSizeId = useId();
  const maxDimId = useId();
  const qualityId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [maxSizeMb, setMaxSizeMb] = useState('0.5');
  const [maxDimension, setMaxDimension] = useState('1920');
  const [quality, setQuality] = useState(80);
  const [results, setResults] = useState<CompressedResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFiles(Array.from(event.target.files ?? []));
    setResults([]);
    setError(null);
    setStatus(null);
  }

  async function handleCompress() {
    if (files.length === 0) {
      setError('Choose at least one image first.');
      return;
    }
    const targetMb = Number(maxSizeMb);
    if (!Number.isFinite(targetMb) || targetMb <= 0) {
      setError('Target size (MB) must be a positive number, for example 0.2 or 1.');
      return;
    }
    const maxDimValue = maxDimension.trim().length > 0 ? parsePositiveInt(maxDimension) : null;
    if (maxDimension.trim().length > 0 && maxDimValue === null) {
      setError('Maximum width or height must be a whole number above 0, or left blank.');
      return;
    }

    setBusy(true);
    setError(null);
    setResults([]);
    setStatus('Compressing images in your browser...');

    try {
      const { default: imageCompression } = await import('browser-image-compression');
      const done: CompressedResult[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]!;
        setStatus(`Compressing ${file.name} (${i + 1} of ${files.length})...`);
        // useWebWorker: false keeps everything local without loading any external script from a CDN.
        const compressed = await imageCompression(file, {
          maxSizeMB: targetMb,
          maxWidthOrHeight: maxDimValue ?? undefined,
          initialQuality: quality / 100,
          useWebWorker: false,
        });
        const ext = extensionFor(compressed.type || file.type);
        done.push({
          id: `${file.name}-${i}`,
          outputName: outputImageName(file.name, 'compressed', ext),
          beforeBytes: file.size,
          blob: compressed,
        });
      }
      setResults(done);
      setStatus(`Compressed ${done.length} image${done.length === 1 ? '' : 's'}. Download each below.`);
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
          accept="image/jpeg,image/png,image/webp,image/*"
          multiple
          onChange={handleFileChange}
        />
        <p className="hint">Useful for passport photos, exam forms and email attachments.</p>
      </div>

      <div className="field">
        <label htmlFor={maxSizeId}>Target maximum file size (MB)</label>
        <input
          id={maxSizeId}
          type="number"
          step="0.1"
          min="0.05"
          className="input"
          value={maxSizeMb}
          onChange={e => setMaxSizeMb(e.target.value)}
        />
        <p className="hint">Example: 0.2 for about 200 KB, or 1 for 1 MB.</p>
      </div>

      <div className="field">
        <label htmlFor={maxDimId}>Maximum width or height in pixels (optional)</label>
        <input
          id={maxDimId}
          type="number"
          min="1"
          className="input"
          value={maxDimension}
          onChange={e => setMaxDimension(e.target.value)}
        />
        <p className="hint">Leave blank to keep original dimensions.</p>
      </div>

      <div className="field">
        <label htmlFor={qualityId}>Starting quality ({quality}%)</label>
        <input
          id={qualityId}
          type="range"
          min={30}
          max={95}
          step={5}
          className="file-range"
          value={quality}
          onChange={e => setQuality(Number(e.target.value))}
        />
      </div>

      <div className="cluster">
        <button type="button" className="btn" disabled={files.length === 0 || busy} onClick={handleCompress}>
          {busy
            ? 'Compressing...'
            : `Compress ${files.length > 0 ? `${files.length} ` : ''}image${files.length === 1 ? '' : 's'}`}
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

      {results.length > 0 && (
        <div className="stack">
          <h2>Compressed images</h2>
          <ul className="file-list">
            {results.map(item => {
              const diff = sizeChange(item.beforeBytes, item.blob.size);
              return (
                <li key={item.id} className="file-list__item">
                  <div className="file-list__meta">
                    <div className="file-list__name">{item.outputName}</div>
                    <div className="file-list__detail">
                      {formatBytes(item.beforeBytes)} to {formatBytes(item.blob.size)}
                      {diff.percent !== null &&
                        (diff.savedBytes >= 0 ? ` (${diff.percent}% smaller)` : ` (${Math.abs(diff.percent)}% larger)`)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => downloadBlob(item.blob, item.outputName)}
                  >
                    Download
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
