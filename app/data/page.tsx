import type { Metadata } from 'next';
import { PageIntro } from '@/components/shell/PageIntro';
import { SmartLink } from '@/components/shell/SmartLink';
import { getDatasets } from '@/lib/data/registry';
import { datasetPath, formatCheckedDate } from '@/lib/data/schema';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Open datasets',
  description:
    'Free Indian and developer reference datasets with official sources, check dates and JSON or CSV downloads.',
  path: '/data/',
});

export default function DataIndexPage() {
  const datasets = getDatasets();
  return (
    <>
      <PageIntro
        title="Open datasets"
        lead="Each dataset names its official source and the date we checked it. Unknown values are left empty, never guessed."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Data', href: '/data/' },
        ]}
      />
      <ul className="grid gap-3 md:grid-cols-2">
        {datasets.map((d) => (
          <li key={d.slug}>
            <SmartLink
              href={datasetPath(d.slug)}
              className="oriz-card-link flex h-full flex-col gap-1.5 rounded-xl border bg-card p-4"
            >
              <span className="text-xs text-muted-foreground">
                {d.category} · checked {formatCheckedDate(d.checked)} · {d.rows.length} rows
              </span>
              <span className="font-semibold">{d.title}</span>
              <span className="line-clamp-3 text-sm text-muted-foreground">{d.description}</span>
            </SmartLink>
          </li>
        ))}
      </ul>
    </>
  );
}
