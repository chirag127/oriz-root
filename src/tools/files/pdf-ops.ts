// Isomorphic pdf-lib operations. Runs in both the browser and Node (for Vitest unit tests).
import { PDFDocument } from 'pdf-lib';
import { A4_LANDSCAPE, A4_PORTRAIT, placeOnPage, type Size } from './image-utils';

export async function mergePdfBytes(inputs: readonly Uint8Array[]): Promise<Uint8Array> {
  if (inputs.length < 2) {
    throw new Error('Choose at least two PDF files to merge.');
  }
  const merged = await PDFDocument.create();
  for (const bytes of inputs) {
    const doc = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    for (const page of pages) {
      merged.addPage(page);
    }
  }
  return merged.save({ useObjectStreams: true });
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}

export async function splitPdfBytes(bytes: Uint8Array, groups: readonly (readonly number[])[]): Promise<Uint8Array[]> {
  const source = await PDFDocument.load(bytes);
  const outputs: Uint8Array[] = [];
  for (const group of groups) {
    const out = await PDFDocument.create();
    const indices = group.map(pageNumber => pageNumber - 1);
    const copied = await out.copyPages(source, indices);
    for (const page of copied) {
      out.addPage(page);
    }
    outputs.push(await out.save({ useObjectStreams: true }));
  }
  return outputs;
}

export interface CompressLiteOptions {
  readonly stripMetadata: boolean;
}

/**
 * Rewrites a PDF into a fresh document with object streams enabled and optional metadata stripping.
 * This does not re-encode embedded images; results depend on how the original PDF was saved.
 */
export async function compressPdfLiteBytes(
  bytes: Uint8Array,
  options: CompressLiteOptions = { stripMetadata: true },
): Promise<Uint8Array> {
  const source = await PDFDocument.load(bytes);
  const clean = await PDFDocument.create();
  const pages = await clean.copyPages(source, source.getPageIndices());
  for (const page of pages) {
    clean.addPage(page);
  }
  if (options.stripMetadata) {
    clean.setTitle('');
    clean.setAuthor('');
    clean.setSubject('');
    clean.setKeywords([]);
    clean.setProducer('');
    clean.setCreator('');
  }
  return clean.save({ useObjectStreams: true });
}

export type PdfPageSizeMode = 'a4-portrait' | 'a4-landscape' | 'fit-image';

export interface PdfImageInput {
  readonly bytes: Uint8Array;
  readonly format: 'jpeg' | 'png';
}

const DEFAULT_MARGIN_PT = 24;

export async function imagesToPdfBytes(
  images: readonly PdfImageInput[],
  pageMode: PdfPageSizeMode,
  marginPt: number = DEFAULT_MARGIN_PT,
): Promise<Uint8Array> {
  if (images.length === 0) {
    throw new Error('Add at least one image.');
  }
  const pdf = await PDFDocument.create();
  for (const item of images) {
    const embedded = item.format === 'png' ? await pdf.embedPng(item.bytes) : await pdf.embedJpg(item.bytes);
    if (pageMode === 'fit-image') {
      const page = pdf.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    } else {
      const pageSize: Size = pageMode === 'a4-landscape' ? A4_LANDSCAPE : A4_PORTRAIT;
      const page = pdf.addPage([pageSize.width, pageSize.height]);
      const box = placeOnPage(embedded.width, embedded.height, pageSize, marginPt);
      page.drawImage(embedded, { x: box.x, y: box.y, width: box.width, height: box.height });
    }
  }
  return pdf.save({ useObjectStreams: true });
}
