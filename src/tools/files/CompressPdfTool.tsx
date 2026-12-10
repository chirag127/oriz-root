import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/StatusAlert';
import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes } from './browser';
import { compressPdfLiteBytes } from './pdf-ops';
import { baseName, describeFileError, formatBytes, sizeChange } from './pdf-utils';

export default function CompressPdfTool() {
  const fileId = useId();
  const stripId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [result, setResult] = useState<{ name: string; bytes: Uint8Array; before: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setResult(null);
    setError(null);
  }

  async function handleCompress() {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const input = new Uint8Array(await file.arrayBuffer());
      const output = await compressPdfLiteBytes(input, { stripMetadata });
      setResult({ name: `${baseName(file.name)}-compressed.pdf`, bytes: output, before: input.byteLength });
    } catch (err) {
      setError(describeFileError(err, file.name));
    } finally {
      setBusy(false);
    }
  }

  const diff = result ? sizeChange(result.before, result.bytes.byteLength) : null;

  return (
    <div className="flex flex-col gap-4">
      <p>
        Lite compression copies every page into a fresh PDF with object streams enabled and optionally removes title,
        author and creator fields. It does not re-encode photos inside the PDF, so scanned PDFs may shrink only a
        little.
      </p>

      <div className="grid gap-2">
        <Label htmlFor={fileId}>Choose a PDF file</Label>
        <Input
          id={fileId}
          type="file" className="cursor-pointer"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
        />
      </div>

      <div className="flex items-center gap-2">
        <input
          id={stripId}
          type="checkbox" className="size-4 shrink-0 accent-primary"
          checked={stripMetadata}
          onChange={e => setStripMetadata(e.target.checked)}
        />
        <Label htmlFor={stripId}>Remove document info (title, author, subject, keywords, creator)</Label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={!file || busy} onClick={handleCompress}>
          {busy ? 'Compressing...' : 'Compress PDF'}
        </Button>
      </div>

      {error && (
        <StatusAlert kind="error" title="Could not compress.">{error}</StatusAlert>
      )}

      {result && diff && (
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground shadow-xs" role="status" aria-live="polite">
          <h2 className="text-lg font-semibold tracking-tight">Result</h2>
          <p>
            Before: <strong>{formatBytes(result.before)}</strong> · After:{' '}
            <strong>{formatBytes(result.bytes.byteLength)}</strong>
            {diff.percent !== null &&
              (diff.savedBytes >= 0
                ? ` (${diff.percent}% smaller, saved ${formatBytes(diff.savedBytes)})`
                : ` (${Math.abs(diff.percent)}% larger; the original was already tightly packed)`)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
             
              onClick={() => downloadBytes(result.bytes, result.name, 'application/pdf')}
            >
              Download {result.name}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
