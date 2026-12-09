import { useId, useState, type ChangeEvent } from 'react';
import { decodeImageFile, downloadBlob, encodeImageOnCanvas } from './browser';
import { extensionFor, mimeFor, outputImageName, type ImageFormat } from './image-utils';
import { describeFileError, formatBytes } from './pdf-utils';

interface ConvertedResult {
  readonly id: string;
  readonly outputName: string;
  readonly beforeBytes: number;
  readonly blob: Blob;
}

export default function ConvertImageTool() {
  const inputId = useId();
  const formatId = useId();
  const qualityId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [targetFormat, setTargetFormat] = useState<ImageFormat>('webp');
  const [quality, setQuality] = useState(85);
  const [results, setResults] = useState<ConvertedResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFiles(Array.from(event.target.files ?? []));
    setResults([]);
    setError(null);
    setStatus(null);
  }

  async function handleConvert() {
    if (files.length === 0) {
      setError('Choose at least one image first.');
      return;
    }
    setBusy(true);
    setError(null);
    setResults([]);
    setStatus('Converting images in your browser...');

    try {
      const outMime = mimeFor(targetFormat);
      const ext = extensionFor(outMime);
      const done: ConvertedResult[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]!;
        const decoded = await decodeImageFile(file);
        const { width, height } = decoded;
        decoded.close();
        const blob = await encodeImageOnCanvas(
          file,
          width,
          height,
          outMime,
          targetFormat === 'png' ? undefined : quality / 100,
        );
        done.push({
          id: `${file.name}-${i}`,
          outputName: outputImageName(file.name, 'converted', ext),
          beforeBytes: file.size,
          blob,
        });
      }
      setResults(done);
      setStatus(`Converted ${done.length} image${done.length === 1 ? '' : 's'} to ${targetFormat.toUpperCase()}.`);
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
          onChange={handleFileChange}
        />
      </div>

      <div className="field">
        <label htmlFor={formatId}>Convert to</label>
        <select
          id={formatId}
          className="input"
          value={targetFormat}
          onChange={e => setTargetFormat(e.target.value as ImageFormat)}
        >
          <option value="webp">WebP (small files, supports transparency)</option>
          <option value="jpeg">JPEG (widely accepted by forms; transparent areas become white)</option>
          <option value="png">PNG (lossless, keeps transparency)</option>
        </select>
      </div>

      {targetFormat !== 'png' && (
        <div className="field">
          <label htmlFor={qualityId}>Quality ({quality}%)</label>
          <input
            id={qualityId}
            type="range"
            min={40}
            max={100}
            step={5}
            className="file-range"
            value={quality}
            onChange={e => setQuality(Number(e.target.value))}
          />
        </div>
      )}

      <div className="cluster">
        <button type="button" className="btn" disabled={files.length === 0 || busy} onClick={handleConvert}>
          {busy ? 'Converting...' : `Convert to ${targetFormat.toUpperCase()}`}
        </button>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not convert. </span>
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
          <h2>Converted images</h2>
          <ul className="file-list">
            {results.map(item => (
              <li key={item.id} className="file-list__item">
                <div className="file-list__meta">
                  <div className="file-list__name">{item.outputName}</div>
                  <div className="file-list__detail">
                    {formatBytes(item.beforeBytes)} to {formatBytes(item.blob.size)}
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
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
