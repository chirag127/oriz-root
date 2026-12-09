export interface TextStats {
  readonly characters: number;
  readonly charactersNoSpaces: number;
  readonly words: number;
  readonly sentences: number;
  readonly paragraphs: number;
  readonly lines: number;
  readonly bytes: number;
  readonly readingMinutes: number;
  readonly speakingMinutes: number;
}

/** Assumed rates, not measured facts: shown to the reader as assumptions. */
export const READING_WPM = 200;
export const SPEAKING_WPM = 130;

export function textStats(text: string): TextStats {
  let characters: number;
  let charactersNoSpaces: number;
  let words: number;
  let sentences: number;

  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const graphemes = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)];
    characters = graphemes.length;
    charactersNoSpaces = graphemes.filter(g => !/^\s+$/u.test(g.segment)).length;
    words = [...new Intl.Segmenter('en', { granularity: 'word' }).segment(text)].filter(s => s.isWordLike).length;
    sentences = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)].filter(s =>
      /[\p{L}\p{N}]/u.test(s.segment),
    ).length;
  } else {
    const chars = Array.from(text);
    characters = chars.length;
    charactersNoSpaces = chars.filter(c => !/\s/u.test(c)).length;
    words = text.split(/\s+/u).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
    sentences = text.split(/[.!?।]+\s*/u).filter(s => /[\p{L}\p{N}]/u.test(s)).length;
  }

  return {
    characters,
    charactersNoSpaces,
    words,
    sentences,
    paragraphs: text.split(/\n\s*\n/).filter(p => p.trim() !== '').length,
    lines: text === '' ? 0 : text.split(/\r\n|\r|\n/).length,
    bytes: new TextEncoder().encode(text).length,
    readingMinutes: words / READING_WPM,
    speakingMinutes: words / SPEAKING_WPM,
  };
}

export function formatMinutes(minutes: number): string {
  if (minutes === 0) return '0 minutes';
  if (minutes < 1) return 'under 1 minute';
  const rounded = Math.round(minutes);
  return `about ${rounded} minute${rounded === 1 ? '' : 's'}`;
}
