import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  baseName,
  describeFileError,
  formatBytes,
  groupFileName,
  moveItem,
  parsePageRanges,
  sizeChange,
  splitEveryN,
  splitEveryPage,
} from './pdf-utils';
import {
  A4_PORTRAIT,
  extensionFor,
  fitWithin,
  mmToPoints,
  outputImageName,
  parsePositiveInt,
  placeOnPage,
  resizeOutputFormat,
} from './image-utils';
import { DEFAULT_FORMAT_OPTIONS, formatReadableText, remToPx, textStats } from './text-utils';
import { compressPdfLiteBytes, getPdfPageCount, imagesToPdfBytes, mergePdfBytes, splitPdfBytes } from './pdf-ops';
import { FILE_TOOLS, getFileTool } from './tools';

async function makePdf(pages: number, title?: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i += 1) doc.addPage([200, 200]);
  if (title) doc.setTitle(title);
  return doc.save();
}

// 1x1 red PNG.
const PNG_1X1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='),
  c => c.charCodeAt(0),
);

describe('parsePageRanges', () => {
  it('parses single pages, ranges and open ranges', () => {
    expect(parsePageRanges('1-3, 5, 8-', 10)).toEqual({ ok: true, groups: [[1, 2, 3], [5], [8, 9, 10]] });
  });
  it('rejects bad input with a plain message', () => {
    for (const bad of ['', 'a', '0', '4-2', '11', '2-12']) {
      expect(parsePageRanges(bad, 10).ok).toBe(false);
    }
    expect(parsePageRanges('1', 0).ok).toBe(false);
  });
});

describe('split helpers', () => {
  it('splits every page and every N pages', () => {
    expect(splitEveryPage(3)).toEqual([[1], [2], [3]]);
    expect(splitEveryN(5, 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(() => splitEveryN(5, 0)).toThrow(RangeError);
  });
  it('names outputs', () => {
    expect(baseName('a.b.pdf')).toBe('a.b');
    expect(baseName('.pdf')).toBe('.pdf');
    expect(groupFileName('report.pdf', [3])).toBe('report-page-3.pdf');
    expect(groupFileName('report.pdf', [1, 2, 3, 4])).toBe('report-pages-1-4.pdf');
  });
});

describe('size and list helpers', () => {
  it('formats bytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(-1)).toBe('unknown size');
  });
  it('computes size change', () => {
    expect(sizeChange(1000, 750)).toEqual({ savedBytes: 250, percent: 25 });
    expect(sizeChange(1000, 1100).percent).toBe(-10);
    expect(sizeChange(0, 10).percent).toBeNull();
  });
  it('moves items without mutating', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(list, 5, 0)).toEqual(list);
    expect(list).toEqual(['a', 'b', 'c']);
  });
  it('explains password-protected and invalid PDFs', () => {
    expect(describeFileError(new Error('Input document is encrypted'), 'x.pdf')).toMatch(/password protected/);
    expect(describeFileError(new Error('Failed to parse PDF document'))).toMatch(/valid PDF/);
  });
});

describe('image helpers', () => {
  it('fits within limits without upscaling', () => {
    expect(fitWithin(4000, 3000, 1200, 1200)).toEqual({ width: 1200, height: 900 });
    expect(fitWithin(800, 600, 1200, null)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1000, 2000, null, 500)).toEqual({ width: 250, height: 500 });
  });
  it('converts mm to points and sizes A4', () => {
    expect(mmToPoints(25.4)).toBeCloseTo(72);
    expect(A4_PORTRAIT.width).toBeCloseTo(595.28, 1);
    expect(A4_PORTRAIT.height).toBeCloseTo(841.89, 1);
  });
  it('centres an image on a page', () => {
    const box = placeOnPage(1000, 500, { width: 600, height: 800 }, 50);
    expect(box.width).toBe(500);
    expect(box.height).toBe(250);
    expect(box.x).toBe(50);
    expect(box.y).toBe(275);
  });
  it('maps formats and names', () => {
    expect(extensionFor('image/jpeg')).toBe('jpg');
    expect(resizeOutputFormat('image/png')).toBe('png');
    expect(resizeOutputFormat('image/heic')).toBe('jpeg');
    expect(outputImageName('photo.heic', 'resized', 'jpg')).toBe('photo-resized.jpg');
    expect(parsePositiveInt(' 42 ')).toBe(42);
    expect(parsePositiveInt('0')).toBeNull();
    expect(parsePositiveInt('1.5')).toBeNull();
  });
});

describe('readable text', () => {
  it('joins wrapped lines, fixes hyphenation and spaces', () => {
    const input = 'Many  PDFs wrap\nevery line at sixty charac-\nters.\n\n\nSecond   paragraph.';
    expect(formatReadableText(input)).toBe('Many PDFs wrap every line at sixty characters.\n\nSecond paragraph.');
  });
  it('keeps capitalised words after a line-end hyphen', () => {
    expect(formatReadableText('Jammu-\nKashmir', DEFAULT_FORMAT_OPTIONS)).toBe('Jammu- Kashmir');
  });
  it('straightens quotes when asked', () => {
    const out = formatReadableText('“Hi” it’s', { ...DEFAULT_FORMAT_OPTIONS, straightenQuotes: true });
    expect(out).toBe('"Hi" it\'s');
  });
  it('counts words, sentences and paragraphs', () => {
    const stats = textStats('One two three. Four five!\n\nनमस्ते दुनिया।');
    expect(stats.words).toBe(7);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
    expect(stats.readingMinutes).toBe(1);
    expect(textStats('').averageWordsPerSentence).toBeNull();
  });
  it('converts rem to px', () => {
    expect(remToPx(1.25)).toBe(20);
  });
});

describe('pdf-lib operations', () => {
  it('merges, splits and counts pages', async () => {
    const merged = await mergePdfBytes([await makePdf(2), await makePdf(3)]);
    expect(await getPdfPageCount(merged)).toBe(5);
    const parts = await splitPdfBytes(merged, [[1, 2], [5]]);
    expect(await Promise.all(parts.map(getPdfPageCount))).toEqual([2, 1]);
    await expect(mergePdfBytes([merged])).rejects.toThrow(/at least two/);
  });
  it('compress-lite keeps pages and strips the title', async () => {
    const out = await compressPdfLiteBytes(await makePdf(2, 'Secret title'));
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getTitle() ?? '').toBe('');
  });
  it('builds a PDF from images', async () => {
    const a4 = await imagesToPdfBytes([{ bytes: PNG_1X1, format: 'png' }], 'a4-portrait');
    const doc = await PDFDocument.load(a4);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPage(0).getWidth()).toBeCloseTo(595.28, 1);
    const fit = await PDFDocument.load(await imagesToPdfBytes([{ bytes: PNG_1X1, format: 'png' }], 'fit-image'));
    expect(fit.getPage(0).getWidth()).toBe(1);
    await expect(imagesToPdfBytes([], 'a4-portrait')).rejects.toThrow();
  });
});

describe('file tool catalogue', () => {
  it('has unique slugs with trailing-slash hrefs', () => {
    const slugs = FILE_TOOLS.map(t => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const t of FILE_TOOLS) expect(t.href).toBe(`/tools/files/${t.slug}/`);
    expect(getFileTool('merge-pdf').title).toBe('Merge PDF files');
    expect(() => getFileTool('nope')).toThrow();
  });
});
