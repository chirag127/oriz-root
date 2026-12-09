import type { APIRoute } from 'astro';
import { DATASETS, getDataset } from '../../../data/registry';

export function getStaticPaths() {
  return DATASETS.map(dataset => ({ params: { dataset: dataset.slug } }));
}

export const GET: APIRoute = ({ params }) => {
  const dataset = getDataset(params.dataset ?? '');
  return new Response(`${JSON.stringify(dataset, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
