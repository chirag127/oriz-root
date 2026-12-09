import { useId, useState, type ChangeEvent } from 'react';
import { decodeImageFile, downloadBlob, encodeImageOnCanvas } from './browser';
import { extensionFor, fitWithin, mimeFor, outputImageName, parsePositiveInt, resizeOutputFormat } from './image-utils';
import { describeFileError, formatBytes } from './pdf-utils';

interface ResizedResult {
  readonly id: string;
  readonly outputName: string;
  readonly beforeDims: string;
  readonly afterDims: string;
  readonly blob: Blob;
}

export default function ResizeImageTool() {
  const inputId = useId();
  const widthId = useId();
  const heightId = useId();
  const qualityId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [maxWidth, setMaxWidth] = useState('1200');
  const [maxHeight, setMaxHeight] = useState('1200');
  const [quality, setQuality] = useState(85);
  const [results, setResults] = useState<ResizedResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFiles(Array.from(event.target.files ?? []));
    setResults([]);
    setError(null);
    setStatus(null);
  }

  async function handleResize() {
    if (files.length === 0) {
      setError('Choose at least one image first.');
      return;
    }
    const w = maxWidth.trim().length > 0 ? parsePositiveInt(maxWidth) : null;
    const h = maxHeight.trim().length > 0 ? parsePositiveInt(maxHeight) : null;
    if (maxWidth.trim().length > 0 && w === null) {
      setError('Maximum width must be a whole number above 0, or left blank.');
      return;
    }
    if (maxHeight.trim().length > 0 && h === null) {
      setError('Maximum height must be a whole number above 0, or left blank.');
      return;
    }
    if (w === null && h === null) {
      setError('Enter a maximum width, a maximum height, or both.');
      return;
    }

    setBusy(true);
    setError(null);
    setResults([]);
    setStatus('Resizing images in your browser...');

    try {
      const done: ResizedResult[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]!;
        const decoded = await decodeImageFile(file);
        const origW = decoded.width;
        const origH = decoded.height;
        decoded.close();
        const fitted = fitWithin(origW, origH, w, h);
        const outFormat = resizeOutputFormat(file.type);
        const outMime = mimeFor(outFormat);
        const blob = await encodeImageOnCanvas(
          file,
          fitted.width,
          fitted.height,
          outMime,
          outFormat === 'png' ? undefined : quality / 100,
        );
        done.push({
          id: `${file.name}-${i}`,
          outputName: outputImageName(file.name, `${fitted.width}x${fitted.height}`, extensionFor(outMime)),
          beforeDims: `${origW} x ${origH}`,
          afterDims: `${fitted.width} x ${fitted.height}`,
          blob,
        });
      }
      setResults(done);
      setStatus(`Resized ${done.length} image${done.length === 1 ? '' : 's'}. Smaller images were not enlarged.`);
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
      </div>

      <div className="field">
        <label htmlFor={widthId}>Maximum width (pixels)</label>
        <input
          id={widthId}
          type="number"
          min="1"
          className="input"
          value={maxWidth}
          onChange={e => setMaxWidth(e.target.value)}
        />
        <p className="hint">Aspect ratio is always kept. Images smaller than this size are not stretched.</p>
      </div>

      <div className="field">
        <label htmlFor={heightId}>Maximum height (pixels)</label>
        <input
          id={heightId}
          type="number"
          min="1"
          className="input"
          value={maxHeight}
          onChange={e => setMaxHeight(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor={qualityId}>JPEG and WebP quality ({quality}%)</label>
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

      <div className="cluster">
        <button type="button" className="btn" disabled={files.length === 0 || busy} onClick={handleResize}>
          {busy ? 'Resizing...' : 'Resize images'}
        </button>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not resize. </span>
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
          <h2>Resized images</h2>
          <ul className="file-list">
            {results.map(item => (
              <li key={item.id} className="file-list__item">
                <div className="file-list__meta">
                  <div className="file-list__name">{item.outputName}</div>
                  <div className="file-list__detail">
                    {item.beforeDims} px to {item.afterDims} px · {formatBytes(item.blob.size)}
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
