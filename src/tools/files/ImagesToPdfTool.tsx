import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { StatusAlert } from '@/components/StatusAlert';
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={inputId}>Choose images</Label>
        <Input
          id={inputId}
          type="file" className="cursor-pointer"
          accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/*"
          multiple
          onChange={handleAdd}
        />
        <p className="text-sm text-muted-foreground">Supports JPEG, PNG, WebP and other images your browser can display.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={pageModeId}>Page size</Label>
        <NativeSelect
          id={pageModeId} className="w-full"
          value={pageMode}
          onChange={e => setPageMode(e.target.value as PdfPageSizeMode)}
        >
          <NativeSelectOption value="a4-portrait">A4 portrait (210 x 297 mm, centred with margin)</NativeSelectOption>
          <NativeSelectOption value="a4-landscape">A4 landscape (297 x 210 mm, centred with margin)</NativeSelectOption>
          <NativeSelectOption value="fit-image">Match each image size (no margin)</NativeSelectOption>
        </NativeSelect>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not build PDF.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {items.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Page order ({items.length})</h2>
          <ol className="grid gap-2">
            {items.map((item, index) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="font-medium wrap-anywhere">
                    {index + 1}. {item.file.name}
                  </div>
                  <div className="text-sm text-muted-foreground">{formatBytes(item.file.size)}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={index === 0 || busy}
                    onClick={() => setItems(prev => moveItem(prev, index, index - 1))}
                  >
                    Move up
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={index === items.length - 1 || busy}
                    onClick={() => setItems(prev => moveItem(prev, index, index + 1))}
                  >
                    Move down
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => setItems(prev => prev.filter((_, i) => i !== index))}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={busy} onClick={handleBuild}>
              {busy ? 'Creating PDF...' : `Create PDF (${items.length} ${items.length === 1 ? 'page' : 'pages'})`}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setItems([]);
                setError(null);
                setStatus(null);
              }}
            >
              Clear list
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
