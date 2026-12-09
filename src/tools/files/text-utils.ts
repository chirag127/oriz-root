// Pure helpers for the readable text formatter and font-size preview.

export interface FormatOptions {
  /** Join lines inside a paragraph, as copied from PDFs and emails. */
  readonly joinWrappedLines: boolean;
  /** Rejoin words split by a hyphen at a line end ("exam-\nple" to "example"). */
  readonly fixHyphenation: boolean;
  /** Turn runs of spaces, tabs and no-break spaces into one space. */
  readonly collapseSpaces: boolean;
  /** Replace curly quotes with straight ones. */
  readonly straightenQuotes: boolean;
  /** Put a blank line between paragraphs. */
  readonly blankLineBetweenParagraphs: boolean;
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  joinWrappedLines: true,
  fixHyphenation: true,
  collapseSpaces: true,
  straightenQuotes: false,
  blankLineBetweenParagraphs: true,
};

export function formatReadableText(input: string, options: FormatOptions = DEFAULT_FORMAT_OPTIONS): string {
  let text = input.replace(/\r\n?/g, '\n');
  text = text
    .split('\n')
    .map(line => line.trim())
    .join('\n');
  if (options.fixHyphenation) {
    text = text.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2');
  }
  const paragraphs = text
    .split(/\n{2,}/)
    .map(paragraph => {
      let result = paragraph;
      if (options.joinWrappedLines) result = result.replace(/\n/g, ' ');
      if (options.collapseSpaces) result = result.replace(/[ \t ]+/g, ' ');
      if (options.straightenQuotes) result = result.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
      return result.trim();
    })
    .filter(paragraph => paragraph.length > 0);
  return paragraphs.join(options.blankLineBetweenParagraphs ? '\n\n' : '\n');
}

// Planning figure only, not a measured fact about any reader. Shown to users as an estimate.
export const ASSUMED_WORDS_PER_MINUTE = 200;

export interface TextStats {
  readonly words: number;
  readonly sentences: number;
  readonly paragraphs: number;
  /** One decimal. Null when there are no sentences. */
  readonly averageWordsPerSentence: number | null;
  readonly readingMinutes: number;
}

export function textStats(text: string): TextStats {
  // \p{M} keeps Devanagari and Odia vowel signs (combining marks) inside their word.
  const words = text.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0;
  // Sentence ends: . ! ? and the Devanagari danda (U+0964).
  const sentences = text
    .split(/[.!?।]+(?:\s+|$)/u)
    .map(part => part.trim())
    .filter(part => /[\p{L}\p{N}]/u.test(part)).length;
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .filter(part => part.trim().length > 0).length;
  return {
    words,
    sentences,
    paragraphs,
    averageWordsPerSentence: sentences > 0 ? Math.round((words / sentences) * 10) / 10 : null,
    readingMinutes: words > 0 ? Math.max(1, Math.ceil(words / ASSUMED_WORDS_PER_MINUTE)) : 0,
  };
}

// 16px is the initial "medium" font size in all major browsers unless the user changes it.
// https://developer.mozilla.org/en-US/docs/Web/CSS/font-size
export const BROWSER_DEFAULT_FONT_PX = 16;

export function remToPx(rem: number, rootPx: number = BROWSER_DEFAULT_FONT_PX): number {
  return Math.round(rem * rootPx * 100) / 100;
}
