// Build guard: fails if dist exceeds 18,000 files (Cloudflare Workers Free limit is 20,000),
// if any single file exceeds 25 MiB (Cloudflare static assets per-file limit),
// or if any .map source map leaked into dist.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const DIST_DIR = resolve(process.argv[2] ?? join(process.cwd(), 'dist'));
const FILE_LIMIT = 18_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

if (!existsSync(DIST_DIR)) {
  console.error(`Missing build output directory: ${DIST_DIR}`);
  process.exit(1);
}

let fileCount = 0;
let totalBytes = 0;
const oversized: Array<{ path: string; bytes: number }> = [];
const leakedMaps: string[] = [];

function walk(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile()) {
      fileCount += 1;
      const size = statSync(fullPath).size;
      totalBytes += size;
      const rel = relative(DIST_DIR, fullPath).replaceAll('\\', '/');
      if (size > MAX_FILE_BYTES) {
        oversized.push({ path: rel, bytes: size });
      }
      if (rel.endsWith('.map')) {
        leakedMaps.push(rel);
      }
    }
  }
}

walk(DIST_DIR);

if (oversized.length > 0) {
  console.error('Files over 25 MiB:');
  for (const item of oversized) {
    console.error(`  ${item.path} (${(item.bytes / (1024 * 1024)).toFixed(2)} MiB)`);
  }
  process.exit(1);
}

if (leakedMaps.length > 0) {
  console.error('Source maps leaked into dist:', leakedMaps);
  process.exit(1);
}

if (fileCount > FILE_LIMIT) {
  console.error(`dist has ${fileCount} files; limit is ${FILE_LIMIT} (Cloudflare Free: 20,000).`);
  process.exit(1);
}

const totalMiB = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`dist check OK: ${fileCount}/${FILE_LIMIT} files, ${totalMiB} MiB total, 0 oversized, 0 .map leaks`);
