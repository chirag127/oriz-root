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
    <div className="stack">
      <div className="field">
        <label htmlFor={inputId}>Paste text to clean up</label>
        <textarea
          id={inputId}
          className="textarea"
          value={input}
          onChange={e => {
            setInput(e.target.value);
            setCopied(false);
          }}
        />
      </div>

      <fieldset className="field">
        <legend>Cleanup options</legend>
        <div className="choice">
          <input
            id={`${inputId}-join`}
            type="checkbox"
            checked={options.joinWrappedLines}
            onChange={() => toggle('joinWrappedLines')}
          />
          <label htmlFor={`${inputId}-join`}>Join wrapped lines inside each paragraph</label>
        </div>
        <div className="choice">
          <input
            id={`${inputId}-hyphen`}
            type="checkbox"
            checked={options.fixHyphenation}
            onChange={() => toggle('fixHyphenation')}
          />
          <label htmlFor={`${inputId}-hyphen`}>Rejoin words split by a hyphen at the end of a line</label>
        </div>
        <div className="choice">
          <input
            id={`${inputId}-spaces`}
            type="checkbox"
            checked={options.collapseSpaces}
            onChange={() => toggle('collapseSpaces')}
          />
          <label htmlFor={`${inputId}-spaces`}>Collapse repeated spaces and tabs</label>
        </div>
        <div className="choice">
          <input
            id={`${inputId}-quotes`}
            type="checkbox"
            checked={options.straightenQuotes}
            onChange={() => toggle('straightenQuotes')}
          />
          <label htmlFor={`${inputId}-quotes`}>Replace curly quotes with straight quotes</label>
        </div>
        <div className="choice">
          <input
            id={`${inputId}-blank`}
            type="checkbox"
            checked={options.blankLineBetweenParagraphs}
            onChange={() => toggle('blankLineBetweenParagraphs')}
          />
          <label htmlFor={`${inputId}-blank`}>Keep one blank line between paragraphs</label>
        </div>
      </fieldset>

      <div className="tool-stats" aria-label="Text statistics">
        <div className="tool-stat">
          <span className="tool-stat__label">Words</span>
          <span className="tool-stat__value">{stats.words}</span>
        </div>
        <div className="tool-stat">
          <span className="tool-stat__label">Sentences</span>
          <span className="tool-stat__value">{stats.sentences}</span>
        </div>
        <div className="tool-stat">
          <span className="tool-stat__label">Paragraphs</span>
          <span className="tool-stat__value">{stats.paragraphs}</span>
        </div>
        <div className="tool-stat">
          <span className="tool-stat__label">Avg words / sentence</span>
          <span className="tool-stat__value">{stats.averageWordsPerSentence ?? '—'}</span>
        </div>
        <div className="tool-stat">
          <span className="tool-stat__label">Est. read ({ASSUMED_WORDS_PER_MINUTE} wpm)</span>
          <span className="tool-stat__value">{stats.readingMinutes > 0 ? `${stats.readingMinutes} min` : '0 min'}</span>
        </div>
      </div>

      <div className="field">
        <label htmlFor={outputId}>Formatted text</label>
        <textarea id={outputId} className="textarea" readOnly value={formatted} />
      </div>

      <div className="cluster">
        <button type="button" className="btn" disabled={!formatted} onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy formatted text'}
        </button>
        <button type="button" className="btn btn--secondary" disabled={!formatted} onClick={handleDownload}>
          Download .txt
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            setInput('');
            setCopied(false);
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
