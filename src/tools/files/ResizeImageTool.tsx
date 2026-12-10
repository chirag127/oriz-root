import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/StatusAlert';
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={inputId}>Choose images</Label>
        <Input
          id={inputId}
          type="file" className="cursor-pointer"
          accept="image/jpeg,image/png,image/webp,image/*"
          multiple
          onChange={handleFileChange}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={widthId}>Maximum width (pixels)</Label>
        <Input
          id={widthId}
          type="number"
          min="1"
          value={maxWidth}
          onChange={e => setMaxWidth(e.target.value)}
        />
        <p className="text-sm text-muted-foreground">Aspect ratio is always kept. Images smaller than this size are not stretched.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={heightId}>Maximum height (pixels)</Label>
        <Input
          id={heightId}
          type="number"
          min="1"
          value={maxHeight}
          onChange={e => setMaxHeight(e.target.value)}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={qualityId}>JPEG and WebP quality ({quality}%)</Label>
        <input
          id={qualityId}
          type="range"
          min={40}
          max={100}
          step={5}
          className="w-full accent-primary"
          value={quality}
          onChange={e => setQuality(Number(e.target.value))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={files.length === 0 || busy} onClick={handleResize}>
          {busy ? 'Resizing...' : 'Resize images'}
        </Button>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not resize.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Resized images</h2>
          <ul className="grid gap-2">
            {results.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="font-medium wrap-anywhere">{item.outputName}</div>
                  <div className="text-sm text-muted-foreground">
                    {item.beforeDims} px to {item.afterDims} px · {formatBytes(item.blob.size)}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => downloadBlob(item.blob, item.outputName)}
                >
                  Download
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
