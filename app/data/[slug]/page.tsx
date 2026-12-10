import { JsonLd } from '@chirag127/seo';
import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { getDataset, getDatasets } from '@/lib/data/registry';
import { datasetJsonLd, datasetPath, formatCell, formatCheckedDate } from '@/lib/data/schema';
import { pageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/site';

interface Params {
  readonly params: Promise<{ slug: string }>;
}

/** Large datasets show this many rows on the page; the full set is in the downloads. */
const PREVIEW_ROWS = 300;

export const dynamicParams = false;

export function generateStaticParams() {
  return getDatasets().map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const d = getDataset(slug);
  return pageMetadata({ title: d.title, description: d.description.slice(0, 300), path: datasetPath(slug) });
}

export default async function DatasetPage({ params }: Params) {
  const { slug } = await params;
  const d = getDataset(slug);
  const rows = d.rows.slice(0, PREVIEW_ROWS);
  const base = datasetPath(slug);
  return (
    <>
      <JsonLd data={datasetJsonLd(d, new URL(SITE.url))} />
      <PageIntro
        title={d.title}
        lead={d.description}
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Data', href: '/data/' },
          { label: d.title, href: base },
        ]}
      />
      <div className="space-y-6">
        <dl className="grid gap-x-6 gap-y-2 rounded-xl border bg-card p-4 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted-foreground">Source</dt>
          <dd>
            <a href={d.source.url} rel="noopener" className="font-medium underline underline-offset-4">
              {d.source.name}
            </a>
          </dd>
          <dt className="text-muted-foreground">Checked</dt>
          <dd>{formatCheckedDate(d.checked)}</dd>
          {d.period && (
            <>
              <dt className="text-muted-foreground">Period</dt>
              <dd>{d.period}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Download</dt>
          <dd className="flex gap-3">
            <a href={`${base}data.json`} className="font-medium underline underline-offset-4" download>
              JSON
            </a>
            <a href={`${base}data.csv`} className="font-medium underline underline-offset-4" download>
              CSV
            </a>
          </dd>
        </dl>
        {d.notes.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {d.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">{d.title}</caption>
            <thead className="bg-muted/50">
              <tr>
                {d.columns.map((c) => (
                  <th key={c.key} scope="col" className="border-b px-3 py-2 font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static build-time rows
                <tr key={i} className="border-b last:border-0">
                  {d.columns.map((c) => (
                    <td key={c.key} className="px-3 py-1.5 align-top">
                      {formatCell(c, row[c.key] ?? null)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.rows.length > PREVIEW_ROWS && (
          <p className="text-sm text-muted-foreground">
            Showing {PREVIEW_ROWS} of {d.rows.length} rows. Download the JSON or CSV for the full set.
          </p>
        )}
      </div>
    </>
  );
}
