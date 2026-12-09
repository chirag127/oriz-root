// Catalogue of the in-browser file and reading tools. src/tools/registry.ts re-exports FILE_TOOLS.

export type FilePrivacy = 'files' | 'text' | 'link';

export interface FileToolInfo {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly group: 'files';
  readonly groupLabel: 'Files and reading';
  readonly privacy: FilePrivacy;
}

function tool(slug: string, title: string, description: string, privacy: FilePrivacy = 'files'): FileToolInfo {
  return {
    group: 'files',
    groupLabel: 'Files and reading',
    slug,
    title,
    description,
    href: `/tools/files/${slug}/`,
    privacy,
  };
}

export const FILE_TOOLS: readonly FileToolInfo[] = [
  tool('merge-pdf', 'Merge PDF files', 'Join several PDF files into one, in the order you choose.'),
  tool('split-pdf', 'Split a PDF', 'Save every page, or chosen page ranges, as separate PDF files.'),
  tool('compress-pdf', 'Compress a PDF (lite)', 'Rewrite a PDF more compactly and remove its document info.'),
  tool('images-to-pdf', 'Images to PDF', 'Turn photos and scans into one PDF, on A4 or at image size.'),
  tool('pdf-to-images', 'PDF to images', 'Save each PDF page as a PNG or JPEG image.'),
  tool('compress-image', 'Compress images', 'Make JPEG, PNG and WebP images smaller for forms and email.'),
  tool('resize-image', 'Resize images', 'Shrink images to a maximum width and height.'),
  tool('convert-image', 'Convert images', 'Change images between JPEG, PNG and WebP.'),
  tool(
    'readable-text',
    'Readable text formatter',
    'Clean up text copied from PDFs: join broken lines and fix spacing.',
    'text',
  ),
  tool('font-size-preview', 'Font size preview', 'See how text reads at different sizes and line heights.', 'text'),
  tool(
    'contrast-checker',
    'Colour contrast checker',
    'Check text and background colours against WCAG contrast rules.',
    'link',
  ),
];

export function getFileTool(slug: string): FileToolInfo {
  const found = FILE_TOOLS.find(entry => entry.slug === slug);
  if (!found) throw new Error(`Unknown file tool: ${slug}`);
  return found;
}
