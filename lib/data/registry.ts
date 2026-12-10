// Build-time loader for data/datasets/<slug>/dataset.json.
// Invalid dataset files throw so bad data fails the build.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { assertDataset, CATEGORIES, type Dataset } from './schema';

const DATASETS_DIR = resolve(process.cwd(), 'data', 'datasets');

let cached: readonly Dataset[] | null = null;

export function getDatasets(): readonly Dataset[] {
  if (cached) return cached;
  const folders = readdirSync(DATASETS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  cached = folders
    .map((slug) => {
      const raw = JSON.parse(readFileSync(join(DATASETS_DIR, slug, 'dataset.json'), 'utf8')) as unknown;
      return assertDataset(raw, slug);
    })
    .sort(
      (a, b) =>
        CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
        a.title.localeCompare(b.title, 'en'),
    );
  return cached;
}

export function getDataset(slug: string): Dataset {
  const found = getDatasets().find((d) => d.slug === slug);
  if (!found) throw new Error(`Unknown dataset: ${slug}`);
  return found;
}
