import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useId, useMemo, useState } from 'react';
import { downloadBlob } from './browser';
import {
  ASSUMED_WORDS_PER_MINUTE,
  DEFAULT_FORMAT_OPTIONS,
  formatReadableText,
  textStats,
  type FormatOptions,
} from './text-utils';

const SAMPLE_TEXT = `Many government circulars and bank PDFs wrap
every line at sixty charac-
ters.   When you copy them, the breaks stay
in the middle of sentences.

Paste that text here to join broken lines,
rejoin split words, and clean up extra   spaces.`;

export default function ReadableTextTool() {
  const inputId = useId();
  const outputId = useId();
  const [input, setInput] = useState(SAMPLE_TEXT);
  const [options, setOptions] = useState<FormatOptions>(DEFAULT_FORMAT_OPTIONS);
  const [copied, setCopied] = useState(false);

  const formatted = useMemo(() => formatReadableText(input, options), [input, options]);
  const stats = useMemo(() => textStats(formatted), [formatted]);

  function toggle(key: keyof FormatOptions) {
    setCopied(false);
    setOptions(prev => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleCopy() {
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function handleDownload() {
    if (!formatted) return;
    downloadBlob(new Blob([formatted], { type: 'text/plain;charset=utf-8' }), 'readable-text.txt');
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={inputId}>Paste text to clean up</Label>
        <Textarea
          id={inputId} className="min-h-32"
          value={input}
          onChange={e => {
            setInput(e.target.value);
            setCopied(false);
          }}
        />
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Cleanup options</legend>
        <div className="flex items-center gap-2">
          <input
            id={`${inputId}-join`}
            type="checkbox" className="size-4 shrink-0 accent-primary"
            checked={options.joinWrappedLines}
            onChange={() => toggle('joinWrappedLines')}
          />
          <Label htmlFor={`${inputId}-join`}>Join wrapped lines inside each paragraph</Label>
        </div>
        <div className="flex items-center gap-2">
          <input
            id={`${inputId}-hyphen`}
            type="checkbox" className="size-4 shrink-0 accent-primary"
            checked={options.fixHyphenation}
            onChange={() => toggle('fixHyphenation')}
          />
          <Label htmlFor={`${inputId}-hyphen`}>Rejoin words split by a hyphen at the end of a line</Label>
        </div>
        <div className="flex items-center gap-2">
          <input
            id={`${inputId}-spaces`}
            type="checkbox" className="size-4 shrink-0 accent-primary"
            checked={options.collapseSpaces}
            onChange={() => toggle('collapseSpaces')}
          />
          <Label htmlFor={`${inputId}-spaces`}>Collapse repeated spaces and tabs</Label>
        </div>
        <div className="flex items-center gap-2">
          <input
            id={`${inputId}-quotes`}
            type="checkbox" className="size-4 shrink-0 accent-primary"
            checked={options.straightenQuotes}
            onChange={() => toggle('straightenQuotes')}
          />
          <Label htmlFor={`${inputId}-quotes`}>Replace curly quotes with straight quotes</Label>
        </div>
        <div className="flex items-center gap-2">
          <input
            id={`${inputId}-blank`}
            type="checkbox" className="size-4 shrink-0 accent-primary"
            checked={options.blankLineBetweenParagraphs}
            onChange={() => toggle('blankLineBetweenParagraphs')}
          />
          <Label htmlFor={`${inputId}-blank`}>Keep one blank line between paragraphs</Label>
        </div>
      </fieldset>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2" aria-label="Text statistics">
        <div className="rounded-lg border bg-card px-3 py-2 text-card-foreground">
          <span className="block text-xs text-muted-foreground">Words</span>
          <span className="block text-lg font-semibold">{stats.words}</span>
        </div>
        <div className="rounded-lg border bg-card px-3 py-2 text-card-foreground">
          <span className="block text-xs text-muted-foreground">Sentences</span>
          <span className="block text-lg font-semibold">{stats.sentences}</span>
        </div>
        <div className="rounded-lg border bg-card px-3 py-2 text-card-foreground">
          <span className="block text-xs text-muted-foreground">Paragraphs</span>
          <span className="block text-lg font-semibold">{stats.paragraphs}</span>
        </div>
        <div className="rounded-lg border bg-card px-3 py-2 text-card-foreground">
          <span className="block text-xs text-muted-foreground">Avg words / sentence</span>
          <span className="block text-lg font-semibold">{stats.averageWordsPerSentence ?? '—'}</span>
        </div>
        <div className="rounded-lg border bg-card px-3 py-2 text-card-foreground">
          <span className="block text-xs text-muted-foreground">Est. read ({ASSUMED_WORDS_PER_MINUTE} wpm)</span>
          <span className="block text-lg font-semibold">{stats.readingMinutes > 0 ? `${stats.readingMinutes} min` : '0 min'}</span>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={outputId}>Formatted text</Label>
        <Textarea id={outputId} className="min-h-32" readOnly value={formatted} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={!formatted} onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy formatted text'}
        </Button>
        <Button type="button" variant="outline" disabled={!formatted} onClick={handleDownload}>
          Download .txt
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setInput('');
            setCopied(false);
          }}
        >
          Clear
        </Button>
      </div>
    </div>
  );
}
