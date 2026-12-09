// Loads every src/data/<slug>/dataset.json at build time and validates it.
// An invalid file throws, so a bad dataset fails the build instead of shipping.
import { assertDataset, CATEGORIES, type Dataset } from './schema.ts';

const files = import.meta.glob<unknown>('./*/dataset.json', { eager: true, import: 'default' });

export const DATASETS: readonly Dataset[] = Object.entries(files)
  .map(([path, value]) => assertDataset(value, path.split('/')[1] ?? ''))
  .sort(
    (a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.title.localeCompare(b.title, 'en'),
  );

export function getDataset(slug: string): Dataset {
  const dataset = DATASETS.find(d => d.slug === slug);
  if (!dataset) throw new Error(`Unknown dataset: ${slug}`);
  return dataset;
}
