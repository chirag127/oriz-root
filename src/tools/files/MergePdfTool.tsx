import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/StatusAlert';
import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes } from './browser';
import { mergePdfBytes } from './pdf-ops';
import { describeFileError, formatBytes, moveItem } from './pdf-utils';

interface QueuedPdf {
  readonly id: string;
  readonly file: File;
}

export default function MergePdfTool() {
  const inputId = useId();
  const [items, setItems] = useState<QueuedPdf[]>([]);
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

  function handleMove(from: number, to: number) {
    setItems(prev => moveItem(prev, from, to));
  }

  function handleRemove(index: number) {
    setItems(prev => prev.filter((_, i) => i !== index));
  }

  async function handleMerge() {
    if (items.length < 2) {
      setError('Add at least two PDF files to merge.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus('Reading PDF files in your browser...');
    try {
      const buffers: Uint8Array[] = [];
      for (const item of items) {
        try {
          buffers.push(new Uint8Array(await item.file.arrayBuffer()));
        } catch (err) {
          throw new Error(describeFileError(err, item.file.name));
        }
      }
      setStatus('Joining pages...');
      const merged = await mergePdfBytes(buffers);
      downloadBytes(merged, 'merged.pdf', 'application/pdf');
      setStatus(`Done. Saved merged.pdf (${formatBytes(merged.byteLength)}).`);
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
        <Label htmlFor={inputId}>Choose PDF files</Label>
        <Input
          id={inputId}
          type="file" className="cursor-pointer"
          accept="application/pdf,.pdf"
          multiple
          onChange={handleAdd}
        />
        <p className="text-sm text-muted-foreground">You can pick several files at once, or add more in steps.</p>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not merge.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {items.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Order of files ({items.length})</h2>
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
                    onClick={() => handleMove(index, index - 1)}
                  >
                    Move up
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={index === items.length - 1 || busy}
                    onClick={() => handleMove(index, index + 1)}
                  >
                    Move down
                  </Button>
                  <Button type="button" variant="destructive" disabled={busy} onClick={() => handleRemove(index)}>
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={busy || items.length < 2} onClick={handleMerge}>
              {busy ? 'Merging...' : `Merge ${items.length} PDFs`}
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
