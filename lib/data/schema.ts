// Dataset file contract for /data. One file per dataset: src/data/<slug>/dataset.json.
// Every dataset names its official source and the date it was checked. Unknown values are null.
import { type Cell, toCsv } from './csv';

export const CATEGORIES = ['India', 'Developer'] as const;
export type Category = (typeof CATEGORIES)[number];
export type ColumnType = 'string' | 'number' | 'boolean';
export type ColumnFormat = 'plain' | 'inr' | 'percent';

export interface Column {
  readonly key: string;
  readonly label: string;
  readonly type: ColumnType;
  readonly format?: ColumnFormat;
  /** Text shown for a null value, for example "No upper limit". Defaults to "Not given". */
  readonly nullLabel?: string;
}

export type Row = Record<string, Cell>;

export interface DatasetSource {
  readonly name: string;
  readonly url: string;
  readonly licence: string | null;
  readonly licenceUrl: string | null;
}

export interface Dataset {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly category: Category;
  /** Period the values apply to, for example "AY 2026-27". Null when the data is a live snapshot. */
  readonly period: string | null;
  readonly source: DatasetSource;
  readonly extraSources: readonly DatasetSource[];
  /** "script": built by scripts/data/fetch.ts. "manual": copied by hand from the source page. */
  readonly method: 'script' | 'manual';
  /** ISO date (YYYY-MM-DD) the values were last checked against the source. */
  readonly checked: string;
  readonly notes: readonly string[];
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COLUMN_TYPES: readonly string[] = ['string', 'number', 'boolean'];
const COLUMN_FORMATS: readonly string[] = ['plain', 'inr', 'percent'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function sourceErrors(value: unknown, where: string): string[] {
  if (!isRecord(value)) return [`${where} must be an object`];
  const errors: string[] = [];
  if (!isText(value.name)) errors.push(`${where}.name is required`);
  if (typeof value.url !== 'string' || !value.url.startsWith('https://'))
    errors.push(`${where}.url must be https`);
  if (value.licence !== null && !isText(value.licence)) errors.push(`${where}.licence must be text or null`);
  if (
    value.licenceUrl !== null &&
    (typeof value.licenceUrl !== 'string' || !value.licenceUrl.startsWith('https://'))
  )
    errors.push(`${where}.licenceUrl must be https or null`);
  return errors;
}

/** Returns every problem found in a dataset file; an empty list means it is valid. */
export function datasetErrors(value: unknown, expectedSlug?: string): string[] {
  if (!isRecord(value)) return ['dataset must be an object'];
  const errors: string[] = [];
  const slug = value.slug;
  if (typeof slug !== 'string' || !SLUG_RE.test(slug))
    errors.push('slug must be lowercase words joined by hyphens');
  if (expectedSlug !== undefined && slug !== expectedSlug)
    errors.push(`slug "${String(slug)}" must match folder "${expectedSlug}"`);
  if (!isText(value.title)) errors.push('title is required');
  // Google Dataset search wants descriptions of 50 to 5000 characters.
  if (
    typeof value.description !== 'string' ||
    value.description.length < 50 ||
    value.description.length > 5000
  )
    errors.push('description must be 50 to 5000 characters');
  if (typeof value.category !== 'string' || !(CATEGORIES as readonly string[]).includes(value.category))
    errors.push(`category must be one of ${CATEGORIES.join(', ')}`);
  if (value.period !== null && !isText(value.period)) errors.push('period must be text or null');
  errors.push(...sourceErrors(value.source, 'source'));
  if (!Array.isArray(value.extraSources)) errors.push('extraSources must be an array');
  else
    for (const [i, s] of value.extraSources.entries()) errors.push(...sourceErrors(s, `extraSources[${i}]`));
  if (value.method !== 'script' && value.method !== 'manual')
    errors.push('method must be "script" or "manual"');
  if (
    typeof value.checked !== 'string' ||
    !DATE_RE.test(value.checked) ||
    Number.isNaN(Date.parse(value.checked))
  )
    errors.push('checked must be an ISO date (YYYY-MM-DD)');
  if (!Array.isArray(value.notes) || !value.notes.every(isText)) errors.push('notes must be a list of text');

  const columns = value.columns;
  const columnTypes = new Map<string, string>();
  if (!Array.isArray(columns) || columns.length === 0) {
    errors.push('columns must be a non-empty array');
  } else {
    columns.forEach((col, i) => {
      if (
        !isRecord(col) ||
        !isText(col.key) ||
        !isText(col.label) ||
        typeof col.type !== 'string' ||
        !COLUMN_TYPES.includes(col.type)
      ) {
        errors.push(`columns[${i}] needs key, label and type (string, number or boolean)`);
        return;
      }
      if (
        col.format !== undefined &&
        (typeof col.format !== 'string' || !COLUMN_FORMATS.includes(col.format))
      )
        errors.push(`columns[${i}].format must be plain, inr or percent`);
      if (col.nullLabel !== undefined && !isText(col.nullLabel))
        errors.push(`columns[${i}].nullLabel must be text`);
      if (columnTypes.has(col.key)) errors.push(`columns[${i}].key "${col.key}" is repeated`);
      columnTypes.set(col.key, col.type);
    });
  }

  const rows = value.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    errors.push('rows must be a non-empty array');
  } else if (columnTypes.size > 0) {
    rows.forEach((row, i) => {
      if (!isRecord(row)) {
        errors.push(`rows[${i}] must be an object`);
        return;
      }
      for (const key of Object.keys(row))
        if (!columnTypes.has(key)) errors.push(`rows[${i}] has unknown key "${key}"`);
      for (const [key, type] of columnTypes) {
        if (!(key in row)) {
          errors.push(`rows[${i}] is missing "${key}" (use null when unknown)`);
          continue;
        }
        const cell = row[key];
        if (cell === null) continue;
        if (typeof cell !== type || (typeof cell === 'number' && !Number.isFinite(cell)))
          errors.push(`rows[${i}].${key} must be ${type} or null`);
      }
    });
  }
  return errors;
}

/** Validates and returns the dataset, or throws with every problem listed (fails the build). */
export function assertDataset(value: unknown, expectedSlug?: string): Dataset {
  const errors = datasetErrors(value, expectedSlug);
  if (errors.length > 0) throw new Error(`Invalid dataset ${expectedSlug ?? ''}:\n- ${errors.join('\n- ')}`);
  return value as Dataset;
}

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export function formatCell(column: Column, value: Cell): string {
  if (value === null) return column.nullLabel ?? 'Not given';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    if (column.format === 'inr') return INR.format(value);
    if (column.format === 'percent') return `${value}%`;
    return String(value);
  }
  return value;
}

export function datasetToCsv(dataset: Dataset): string {
  const keys = dataset.columns.map((c) => c.key);
  return toCsv(
    keys,
    dataset.rows.map((row) => keys.map((key) => row[key] ?? null)),
  );
}

export function formatCheckedDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function datasetPath(slug: string): string {
  return `/data/${slug}/`;
}

/** schema.org Dataset markup for Google Dataset Search. */
export function datasetJsonLd(dataset: Dataset, site: URL): Record<string, unknown> {
  const page = new URL(datasetPath(dataset.slug), site).href;
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: dataset.title,
    description: dataset.description,
    url: page,
    dateModified: dataset.checked,
    isAccessibleForFree: true,
    inLanguage: 'en-IN',
    creator: { '@type': 'Organization', name: 'Oriz', url: site.href },
    isBasedOn: [dataset.source, ...dataset.extraSources].map((s) => s.url),
    ...(dataset.source.licenceUrl ? { license: dataset.source.licenceUrl } : {}),
    ...(dataset.period ? { temporalCoverage: dataset.period } : {}),
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${page}data.json` },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${page}data.csv` },
    ],
  };
}
