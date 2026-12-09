import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { canvasToBlob, downloadBlob } from './browser';
import { extensionFor, mimeFor } from './image-utils';
import { baseName, describeFileError, formatBytes, parsePageRanges } from './pdf-utils';

interface RenderedPage {
  readonly pageNumber: number;
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly blob: Blob;
  readonly previewUrl: string;
}

type RenderFormat = 'png' | 'jpeg';

export default function PdfToImagesTool() {
  const fileId = useId();
  const formatId = useId();
  const scaleId = useId();
  const rangeId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<RenderFormat>('png');
  const [scale, setScale] = useState('1.5');
  const [rangeText, setRangeText] = useState('');
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  function revokePreviews() {
    for (const url of urlsRef.current) URL.revokeObjectURL(url);
    urlsRef.current = [];
  }

  useEffect(() => {
    return () => revokePreviews();
  }, []);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    revokePreviews();
    setPages([]);
    setError(null);
    setStatus(null);
    setFile(event.target.files?.[0] ?? null);
  }

  async function handleRender() {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    revokePreviews();
    setPages([]);
    setError(null);
    setBusy(true);
    setStatus('Loading PDF renderer in your browser...');

    try {
      const [pdfjs, workerModule] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

      const data = new Uint8Array(await file.arrayBuffer());
      const loadingTask = pdfjs.getDocument({ data });
      const doc = await loadingTask.promise;

      let pageNumbers: number[];
      if (rangeText.trim().length === 0) {
        pageNumbers = Array.from({ length: doc.numPages }, (_, index) => index + 1);
      } else {
        const parsed = parsePageRanges(rangeText, doc.numPages);
        if (!parsed.ok) {
          await loadingTask.destroy();
          setError(parsed.error);
          setStatus(null);
          return;
        }
        pageNumbers = Array.from(new Set(parsed.groups.flat()));
      }

      const scaleNumber = Number(scale);
      const mimeType = mimeFor(format);
      const ext = extensionFor(mimeType);
      const stem = baseName(file.name);
      const rendered: RenderedPage[] = [];

      for (let i = 0; i < pageNumbers.length; i += 1) {
        const pageNumber = pageNumbers[i]!;
        setStatus(`Rendering page ${pageNumber} (${i + 1} of ${pageNumbers.length})...`);
        const page = await doc.getPage(pageNumber);
        const viewport = page.getViewport({ scale: scaleNumber });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not open a 2D canvas in this browser.');
        if (format === 'jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const blob = await canvasToBlob(canvas, mimeType, format === 'jpeg' ? 0.9 : undefined);
        const previewUrl = URL.createObjectURL(blob);
        urlsRef.current.push(previewUrl);
        rendered.push({
          pageNumber,
          fileName: `${stem}-page-${pageNumber}.${ext}`,
          width: canvas.width,
          height: canvas.height,
          blob,
          previewUrl,
        });
        page.cleanup();
      }

      await loadingTask.destroy();
      setPages(rendered);
      setStatus(`Rendered ${rendered.length} page${rendered.length === 1 ? '' : 's'}. Download each image below.`);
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

      <div className="field">
        <label htmlFor={formatId}>Image format</label>
        <select
          id={formatId}
          className="input"
          value={format}
          onChange={e => setFormat(e.target.value as RenderFormat)}
        >
          <option value="png">PNG (sharp text and line art)</option>
          <option value="jpeg">JPEG (smaller file size for photos and scans)</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor={scaleId}>Resolution scale</label>
        <select id={scaleId} className="input" value={scale} onChange={e => setScale(e.target.value)}>
          <option value="1">1x (standard screen size, fastest)</option>
          <option value="1.5">1.5x (clear reading)</option>
          <option value="2">2x (sharp print or zoom)</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor={rangeId}>Pages to convert (optional)</label>
        <input
          id={rangeId}
          type="text"
          className="input"
          value={rangeText}
          onChange={e => setRangeText(e.target.value)}
          placeholder="Leave blank for all pages, or type 1-3, 5"
        />
        <p className="hint">Leave blank to render every page in the PDF.</p>
      </div>

      <div className="cluster">
        <button type="button" className="btn" disabled={!file || busy} onClick={handleRender}>
          {busy ? 'Rendering pages...' : 'Convert PDF to images'}
        </button>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon" aria-hidden="true">
            !
          </span>
          <div className="alert__body">
            <span className="alert__label">Could not convert PDF. </span>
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

      {pages.length > 0 && (
        <div className="stack">
          <h2>Rendered pages ({pages.length})</h2>
          <div className="file-grid">
            {pages.map(page => (
              <article key={page.pageNumber} className="file-preview-card">
                <img
                  src={page.previewUrl}
                  alt={`Preview of PDF page ${page.pageNumber}`}
                  className="file-preview-card__img"
                />
                <div className="file-list__name">Page {page.pageNumber}</div>
                <div className="file-list__detail">
                  {page.width} x {page.height} px · {formatBytes(page.blob.size)}
                </div>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => downloadBlob(page.blob, page.fileName)}
                >
                  Download {page.fileName}
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
