import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/StatusAlert';
import { useId, useState, type ChangeEvent } from 'react';
import { downloadBytes } from './browser';
import { getPdfPageCount, splitPdfBytes } from './pdf-ops';
import {
  describeFileError,
  formatBytes,
  groupFileName,
  parsePageRanges,
  splitEveryN,
  splitEveryPage,
} from './pdf-utils';

type SplitMode = 'every-page' | 'ranges' | 'every-n';

interface SplitOutput {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly pages: readonly number[];
}

export default function SplitPdfTool() {
  const fileId = useId();
  const rangeId = useId();
  const chunkId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangeText, setRangeText] = useState('1-2, 3-');
  const [chunkSize, setChunkSize] = useState('2');
  const [outputs, setOutputs] = useState<SplitOutput[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setOutputs([]);
    setError(null);
    setStatus(null);
    setFile(picked);
    setBytes(null);
    setPageCount(null);
    if (!picked) return;
    setBusy(true);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const count = await getPdfPageCount(data);
      setBytes(data);
      setPageCount(count);
      setRangeText(count > 1 ? `1-${Math.ceil(count / 2)}, ${Math.ceil(count / 2) + 1}-${count}` : '1');
      setStatus(`Loaded ${picked.name} (${count} page${count === 1 ? '' : 's'}, ${formatBytes(picked.size)}).`);
    } catch (err) {
      setError(describeFileError(err, picked.name));
    } finally {
      setBusy(false);
    }
  }

  async function handleSplit() {
    if (!file || !bytes || pageCount === null) {
      setError('Choose a PDF file first.');
      return;
    }
    setError(null);
    setOutputs([]);

    let groups: number[][];
    if (mode === 'every-page') {
      groups = splitEveryPage(pageCount);
    } else if (mode === 'every-n') {
      const n = Number(chunkSize.trim());
      if (!Number.isInteger(n) || n < 1) {
        setError('Pages per file must be a whole number of 1 or more.');
        return;
      }
      groups = splitEveryN(pageCount, n);
    } else {
      const parsed = parsePageRanges(rangeText, pageCount);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      groups = parsed.groups;
    }

    setBusy(true);
    setStatus('Splitting PDF in your browser...');
    try {
      const results = await splitPdfBytes(bytes, groups);
      const created: SplitOutput[] = results.map((outBytes, idx) => {
        const pages = groups[idx] ?? [];
        return { name: groupFileName(file.name, pages), bytes: outBytes, pages };
      });
      setOutputs(created);
      setStatus(`Created ${created.length} PDF file${created.length === 1 ? '' : 's'}. Download each below.`);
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

      {pageCount !== null && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">How to split</legend>
          <div className="flex items-center gap-2">
            <input
              id={`${fileId}-ranges`}
              type="radio" className="size-4 shrink-0 accent-primary"
              name="split-mode"
              checked={mode === 'ranges'}
              onChange={() => setMode('ranges')}
            />
            <Label htmlFor={`${fileId}-ranges`}>Chosen page ranges (one file per comma-separated range)</Label>
          </div>
          <div className="flex items-center gap-2">
            <input
              id={`${fileId}-every-page`}
              type="radio" className="size-4 shrink-0 accent-primary"
              name="split-mode"
              checked={mode === 'every-page'}
              onChange={() => setMode('every-page')}
            />
            <Label htmlFor={`${fileId}-every-page`}>Every page as its own PDF ({pageCount} files)</Label>
          </div>
          <div className="flex items-center gap-2">
            <input
              id={`${fileId}-every-n`}
              type="radio" className="size-4 shrink-0 accent-primary"
              name="split-mode"
              checked={mode === 'every-n'}
              onChange={() => setMode('every-n')}
            />
            <Label htmlFor={`${fileId}-every-n`}>Fixed number of pages per file</Label>
          </div>
        </fieldset>
      )}

      {pageCount !== null && mode === 'ranges' && (
        <div className="grid gap-2">
          <Label htmlFor={rangeId}>Page ranges</Label>
          <Input
            id={rangeId}
            type="text"
            value={rangeText}
            onChange={e => setRangeText(e.target.value)}
          />
          <p className="text-sm text-muted-foreground">Example: 1-3, 5, 8- (8- means page 8 to the end). This PDF has {pageCount} pages.</p>
        </div>
      )}

      {pageCount !== null && mode === 'every-n' && (
        <div className="grid gap-2">
          <Label htmlFor={chunkId}>Pages per file</Label>
          <Input
            id={chunkId}
            type="number"
            min={1}
            max={pageCount}
            value={chunkSize}
            onChange={e => setChunkSize(e.target.value)}
          />
        </div>
      )}

      {pageCount !== null && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" disabled={busy} onClick={handleSplit}>
            {busy ? 'Splitting...' : 'Split PDF'}
          </Button>
        </div>
      )}

      {error && (
        <StatusAlert kind="error" title="Could not split.">{error}</StatusAlert>
      )}

      {status && (
        <StatusAlert kind="success" title="Status.">{status}</StatusAlert>
      )}

      {outputs.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold tracking-tight">Split files</h2>
          <ul className="grid gap-2">
            {outputs.map(out => (
              <li key={out.name} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="font-medium wrap-anywhere">{out.name}</div>
                  <div className="text-sm text-muted-foreground">
                    Pages {out.pages[0]}
                    {out.pages.length > 1 ? `–${out.pages[out.pages.length - 1]}` : ''} ·{' '}
                    {formatBytes(out.bytes.byteLength)}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => downloadBytes(out.bytes, out.name, 'application/pdf')}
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
