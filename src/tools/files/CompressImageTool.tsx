import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/StatusAlert';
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
        <p className="text-sm text-muted-foreground">Useful for passport photos, exam forms and email attachments.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={maxSizeId}>Target maximum file size (MB)</Label>
        <Input
          id={maxSizeId}
          type="number"
          step="0.1"
          min="0.05"
          value={maxSizeMb}
          onChange={e => setMaxSizeMb(e.target.value)}
        />
        <p className="text-sm text-muted-foreground">Example: 0.2 for about 200 KB, or 1 for 1 MB.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={maxDimId}>Maximum width or height in pixels (optional)</Label>
        <Input
          id={maxDimId}
          type="number"
          min="1"
          value={maxDimension}
          onChange={e => setMaxDimension(e.target.value)}
        />
        <p className="text-sm text-muted-foreground">Leave blank to keep original dimensions.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={qualityId}>Starting quality ({quality}%)</Label>
        <input
          id={qualityId}
          type="range"
          min={30}
          max={95}
          step={5}
          className="w-full accent-primary"
          value={quality}
          onChange={e => setQuality(Number(e.target.value))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={files.length === 0 || busy} onClick={handleCompress}>
          {busy
            ? 'Compressing...'
            : `Compress ${files.length > 0 ? `${files.length} ` : ''}image${files.length === 1 ? '' : 's'}`}
        </Button>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not compress.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Compressed images</h2>
          <ul className="grid gap-2">
            {results.map(item => {
              const diff = sizeChange(item.beforeBytes, item.blob.size);
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground">
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="font-medium wrap-anywhere">{item.outputName}</div>
                    <div className="text-sm text-muted-foreground">
                      {formatBytes(item.beforeBytes)} to {formatBytes(item.blob.size)}
                      {diff.percent !== null &&
                        (diff.savedBytes >= 0 ? ` (${diff.percent}% smaller)` : ` (${Math.abs(diff.percent)}% larger)`)}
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
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
