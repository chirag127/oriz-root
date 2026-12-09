import type { APIRoute } from 'astro';
import { DATASETS, getDataset } from '../../../data/registry';
import { datasetToCsv } from '../../../data/schema';

export function getStaticPaths() {
  return DATASETS.map(dataset => ({ params: { dataset: dataset.slug } }));
}

export const GET: APIRoute = ({ params }) => {
  const dataset = getDataset(params.dataset ?? '');
  // Byte order mark so spreadsheet apps read the UTF-8 text (for example the rupee sign) correctly.
  return new Response(`﻿${datasetToCsv(dataset)}`, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8' },
  });
};
