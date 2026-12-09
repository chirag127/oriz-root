// Fetches /data datasets from their official sources and writes src/data/<slug>/dataset.json.
// Run from the repo root: node scripts/data/fetch.ts [slug ...]   (no slug = every automated dataset)
// Manual datasets (income-tax-slabs) are copied by hand from the source page; this script never writes them.
// A source that changes shape makes the script fail loudly; it never guesses a missing value.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../../src/data/csv.ts';
import { assertDataset, type Dataset, type Row } from '../../src/data/schema.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const USER_AGENT = 'Mozilla/5.0 (compatible; oriz-data-fetch/1.0; +https://oriz.in/data/)';
const TODAY = new Date().toISOString().slice(0, 10);
// Pinned Razorpay IFSC release (MIT). Bump after checking https://github.com/razorpay/ifsc/releases.
const RAZORPAY_IFSC_VERSION = 'v2.0.62';

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
  return res.text();
}

async function fetchJson(url: string): Promise<unknown> {
  return JSON.parse(await fetchText(url)) as unknown;
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const textOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const boolOrNull = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

async function httpStatusCodes(): Promise<Dataset> {
  const url = 'https://www.iana.org/assignments/http-status-codes/http-status-codes-1.csv';
  const [header, ...lines] = parseCsv(await fetchText(url));
  if (header?.join(',') !== 'Value,Description,Reference')
    throw new Error(`Unexpected IANA header: ${header?.join(',')}`);
  const rows: Row[] = lines
    .filter(([value, description]) => /^\d{3}$/.test(value ?? '') && description !== 'Unassigned')
    .map(([value = '', description = '', reference = '']) => ({
      code: Number(value),
      class: `${value.charAt(0)}xx`,
      description: description.trim(),
      reference: textOrNull(reference),
    }));
  return {
    slug: 'http-status-codes',
    title: 'HTTP status codes',
    description:
      'Every assigned HTTP status code from the IANA Hypertext Transfer Protocol Status Code Registry, with its class, name and defining specification.',
    category: 'Developer',
    period: null,
    source: {
      name: 'IANA HTTP Status Code Registry',
      url: 'https://www.iana.org/assignments/http-status-codes/',
      licence: null,
      licenceUrl: null,
    },
    extraSources: [],
    method: 'script',
    checked: TODAY,
    notes: [
      'Unassigned code ranges are left out.',
      'The reference column names the RFC or other document that defines the code.',
    ],
    columns: [
      { key: 'code', label: 'Code', type: 'number' },
      { key: 'class', label: 'Class', type: 'string' },
      { key: 'description', label: 'Description', type: 'string' },
      { key: 'reference', label: 'Reference', type: 'string' },
    ],
    rows,
  };
}

const MEDIA_TOP_LEVELS = [
  'application',
  'audio',
  'font',
  'haptics',
  'image',
  'message',
  'model',
  'multipart',
  'text',
  'video',
];

async function mediaTypes(): Promise<Dataset> {
  const rows: Row[] = [];
  for (const top of MEDIA_TOP_LEVELS) {
    const [header, ...lines] = parseCsv(await fetchText(`https://www.iana.org/assignments/media-types/${top}.csv`));
    if (header?.join(',') !== 'Name,Template,Reference')
      throw new Error(`Unexpected IANA ${top} header: ${header?.join(',')}`);
    for (const [name = '', template = '', reference = ''] of lines) {
      if (name.trim() === '') continue;
      const subtype = name.trim().split(/\s+/)[0] ?? '';
      rows.push({
        media_type: template.trim() !== '' ? template.trim() : `${top}/${subtype}`,
        top_level: top,
        name: name.trim(),
        status: /deprecated|obsolete/i.test(name) ? 'Deprecated' : 'Current',
        reference: textOrNull(reference),
      });
    }
  }
  return {
    slug: 'media-types',
    title: 'Media types (MIME types)',
    description:
      'All registered media types (MIME types) from the IANA Media Types registry, across every top-level type, with deprecation status and the defining reference.',
    category: 'Developer',
    period: null,
    source: {
      name: 'IANA Media Types registry',
      url: 'https://www.iana.org/assignments/media-types/',
      licence: null,
      licenceUrl: null,
    },
    extraSources: [],
    method: 'script',
    checked: TODAY,
    notes: [
      `Built from the IANA CSV file for each top-level type: ${MEDIA_TOP_LEVELS.join(', ')}.`,
      'The media type is the IANA template, or the top-level type and name when the template is empty.',
      'Status is Deprecated when the IANA name says deprecated or obsoleted.',
    ],
    columns: [
      { key: 'media_type', label: 'Media type', type: 'string' },
      { key: 'top_level', label: 'Top-level type', type: 'string' },
      { key: 'name', label: 'IANA name', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
      { key: 'reference', label: 'Reference', type: 'string' },
    ],
    rows,
  };
}

const RBI_RATES: ReadonlyArray<{ label: string; kind: string }> = [
  { label: 'Policy Repo Rate', kind: 'Policy rate' },
  { label: 'Standing Deposit Facility Rate', kind: 'Policy rate' },
  { label: 'Marginal Standing Facility Rate', kind: 'Policy rate' },
  { label: 'Bank Rate', kind: 'Policy rate' },
  { label: 'Fixed Reverse Repo Rate', kind: 'Policy rate' },
  { label: 'CRR', kind: 'Reserve ratio' },
  { label: 'SLR', kind: 'Reserve ratio' },
];

async function rbiPolicyRates(): Promise<Dataset> {
  const text = htmlToText(await fetchText('https://www.rbi.org.in/'));
  const rows: Row[] = RBI_RATES.map(({ label, kind }) => {
    const match = new RegExp(`(?:^|[^A-Za-z])${label}\\s*:\\s*([0-9]+(?:\\.[0-9]+)?)\\s*%`).exec(text);
    if (!match?.[1])
      throw new Error(`RBI home page no longer shows "${label}"; check the page before editing the parser.`);
    return {
      rate: label === 'CRR' ? 'Cash Reserve Ratio (CRR)' : label === 'SLR' ? 'Statutory Liquidity Ratio (SLR)' : label,
      kind,
      value_percent: Number(match[1]),
    };
  });
  return {
    slug: 'rbi-policy-rates',
    title: 'RBI policy rates and reserve ratios',
    description:
      'Current Reserve Bank of India policy repo rate, standing deposit facility, marginal standing facility, bank rate, fixed reverse repo rate, CRR and SLR, as shown on the RBI website.',
    category: 'India',
    period: `As shown on rbi.org.in on ${TODAY}`,
    source: {
      name: 'Reserve Bank of India home page (Current Rates)',
      url: 'https://www.rbi.org.in/',
      licence: null,
      licenceUrl: null,
    },
    extraSources: [],
    method: 'script',
    checked: TODAY,
    notes: [
      'RBI changes these rates in its monetary policy statements. Run the fetch script after each policy announcement.',
    ],
    columns: [
      { key: 'rate', label: 'Rate', type: 'string' },
      { key: 'kind', label: 'Kind', type: 'string' },
      { key: 'value_percent', label: 'Value', type: 'number', format: 'percent' },
    ],
    rows,
  };
}

async function bankCodes(): Promise<Dataset> {
  const base = `https://raw.githubusercontent.com/razorpay/ifsc/${RAZORPAY_IFSC_VERSION}/src/banknames.json`;
  const names = await fetchJson(base);
  const banks = await fetchJson(
    `https://github.com/razorpay/ifsc/releases/download/${RAZORPAY_IFSC_VERSION}/banks.json`,
  );
  if (!isRecord(names) || !isRecord(banks)) throw new Error('Razorpay IFSC files are not JSON objects');
  const codes = [...new Set([...Object.keys(names), ...Object.keys(banks)])].sort();
  const rows: Row[] = codes.map(code => {
    const info = isRecord(banks[code]) ? (banks[code] as Record<string, unknown>) : {};
    return {
      code,
      name: textOrNull(names[code]),
      type: textOrNull(info.type),
      ifsc: textOrNull(info.ifsc),
      micr: textOrNull(info.micr),
      upi: boolOrNull(info.upi),
      ach_credit: boolOrNull(info.ach_credit),
      ach_debit: boolOrNull(info.ach_debit),
      nach_debit: boolOrNull(info.nach_debit),
      apbs: boolOrNull(info.apbs),
    };
  });
  return {
    slug: 'bank-codes',
    title: 'Indian bank codes (IFSC prefixes)',
    description:
      'Four-letter bank codes used at the start of every IFSC in India, with bank name, bank type, a sample IFSC and support for UPI, ACH, NACH and APBS.',
    category: 'India',
    period: `Razorpay IFSC release ${RAZORPAY_IFSC_VERSION}`,
    source: {
      name: `Razorpay IFSC dataset ${RAZORPAY_IFSC_VERSION}`,
      url: `https://github.com/razorpay/ifsc/releases/tag/${RAZORPAY_IFSC_VERSION}`,
      licence: 'MIT',
      licenceUrl: 'https://github.com/razorpay/ifsc/blob/master/LICENSE',
    },
    extraSources: [
      {
        name: 'RBI list of IFSC and MICR codes (the data Razorpay builds on)',
        url: 'https://www.rbi.org.in/Scripts/IFSCMICRDetails.aspx',
        licence: null,
        licenceUrl: null,
      },
    ],
    method: 'script',
    checked: TODAY,
    notes: [
      'The first four letters of an IFSC are the bank code. The sample IFSC is one branch or the head office of that bank.',
      'Bank type codes come from Razorpay: for example PSB is a public sector bank, PVT a private bank, SFB a small finance bank, RRB a regional rural bank and O-UCB an urban co-operative bank.',
      'A blank value means the dataset does not say; it is not a No.',
    ],
    columns: [
      { key: 'code', label: 'Bank code', type: 'string' },
      { key: 'name', label: 'Bank name', type: 'string' },
      { key: 'type', label: 'Type', type: 'string' },
      { key: 'ifsc', label: 'Sample IFSC', type: 'string' },
      { key: 'micr', label: 'Sample MICR', type: 'string' },
      { key: 'upi', label: 'UPI', type: 'boolean' },
      { key: 'ach_credit', label: 'ACH credit', type: 'boolean' },
      { key: 'ach_debit', label: 'ACH debit', type: 'boolean' },
      { key: 'nach_debit', label: 'NACH debit', type: 'boolean' },
      { key: 'apbs', label: 'APBS', type: 'boolean' },
    ],
    rows,
  };
}

const BUILDERS: Record<string, () => Promise<Dataset>> = {
  'http-status-codes': httpStatusCodes,
  'media-types': mediaTypes,
  'rbi-policy-rates': rbiPolicyRates,
  'bank-codes': bankCodes,
};

/** Pretty JSON with one row per line, so updates give small, readable diffs. */
function serialize(dataset: Dataset): string {
  const { rows, ...meta } = dataset;
  const head = JSON.stringify({ ...meta, rows: '__ROWS__' }, null, 2);
  return `${head.replace('"__ROWS__"', `[\n${rows.map(r => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]`)}\n`;
}

const requested = process.argv.slice(2);
for (const slug of requested.length > 0 ? requested : Object.keys(BUILDERS)) {
  const build = BUILDERS[slug];
  if (!build) {
    console.error(`${slug}: not an automated dataset (manual datasets are edited by hand)`);
    process.exitCode = 1;
    continue;
  }
  try {
    const dataset = assertDataset(await build(), slug);
    const file = join(ROOT, 'src', 'data', slug, 'dataset.json');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, serialize(dataset));
    console.log(`${slug}: ${dataset.rows.length} rows`);
  } catch (error) {
    console.error(`${slug}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
