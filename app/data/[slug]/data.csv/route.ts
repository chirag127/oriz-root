import { getDataset, getDatasets } from '@/lib/data/registry';
import { datasetToCsv } from '@/lib/data/schema';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return getDatasets().map((d) => ({ slug: d.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return new Response(datasetToCsv(getDataset(slug)), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8' },
  });
}
