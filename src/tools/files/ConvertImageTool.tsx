import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { StatusAlert } from '@/components/StatusAlert';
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={inputId}>Choose images</Label>
        <Input
          id={inputId}
          type="file" className="cursor-pointer"
          accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/*"
          multiple
          onChange={handleFileChange}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={formatId}>Convert to</Label>
        <NativeSelect
          id={formatId} className="w-full"
          value={targetFormat}
          onChange={e => setTargetFormat(e.target.value as ImageFormat)}
        >
          <NativeSelectOption value="webp">WebP (small files, supports transparency)</NativeSelectOption>
          <NativeSelectOption value="jpeg">JPEG (widely accepted by forms; transparent areas become white)</NativeSelectOption>
          <NativeSelectOption value="png">PNG (lossless, keeps transparency)</NativeSelectOption>
        </NativeSelect>
      </div>

      {targetFormat !== 'png' && (
        <div className="grid gap-2">
          <Label htmlFor={qualityId}>Quality ({quality}%)</Label>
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
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={files.length === 0 || busy} onClick={handleConvert}>
          {busy ? 'Converting...' : `Convert to ${targetFormat.toUpperCase()}`}
        </Button>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not convert.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Converted images</h2>
          <ul className="grid gap-2">
            {results.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="font-medium wrap-anywhere">{item.outputName}</div>
                  <div className="text-sm text-muted-foreground">
                    {formatBytes(item.beforeBytes)} to {formatBytes(item.blob.size)}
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
