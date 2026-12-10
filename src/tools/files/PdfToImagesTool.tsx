import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { StatusAlert } from '@/components/StatusAlert';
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={fileId}>Choose a PDF file</Label>
        <Input
          id={fileId}
          type="file" className="cursor-pointer"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={formatId}>Image format</Label>
        <NativeSelect
          id={formatId} className="w-full"
          value={format}
          onChange={e => setFormat(e.target.value as RenderFormat)}
        >
          <NativeSelectOption value="png">PNG (sharp text and line art)</NativeSelectOption>
          <NativeSelectOption value="jpeg">JPEG (smaller file size for photos and scans)</NativeSelectOption>
        </NativeSelect>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={scaleId}>Resolution scale</Label>
        <NativeSelect id={scaleId} className="w-full" value={scale} onChange={e => setScale(e.target.value)}>
          <NativeSelectOption value="1">1x (standard screen size, fastest)</NativeSelectOption>
          <NativeSelectOption value="1.5">1.5x (clear reading)</NativeSelectOption>
          <NativeSelectOption value="2">2x (sharp print or zoom)</NativeSelectOption>
        </NativeSelect>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={rangeId}>Pages to convert (optional)</Label>
        <Input
          id={rangeId}
          type="text"
          value={rangeText}
          onChange={e => setRangeText(e.target.value)}
          placeholder="Leave blank for all pages, or type 1-3, 5"
        />
        <p className="text-sm text-muted-foreground">Leave blank to render every page in the PDF.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={!file || busy} onClick={handleRender}>
          {busy ? 'Rendering pages...' : 'Convert PDF to images'}
        </Button>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not convert PDF.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {pages.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Rendered pages ({pages.length})</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map(page => (
              <article key={page.pageNumber} className="flex flex-col gap-2 rounded-xl border bg-card p-3 text-card-foreground shadow-xs">
                <img
                  src={page.previewUrl}
                  alt={`Preview of PDF page ${page.pageNumber}`}
                  className="block h-auto max-w-full rounded-md border bg-white"
                />
                <div className="font-medium wrap-anywhere">Page {page.pageNumber}</div>
                <div className="text-sm text-muted-foreground">
                  {page.width} x {page.height} px · {formatBytes(page.blob.size)}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => downloadBlob(page.blob, page.fileName)}
                >
                  Download {page.fileName}
                </Button>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
