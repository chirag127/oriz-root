// Cloudflare Workers static assets (Free plan): at most 20,000 files per version and 25 MiB per file.
// CI fails above 19,000 files to keep headroom, on any file over 25 MiB, and on any source map.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const MAX_FILES = 19_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const out = resolve(process.cwd(), process.argv[2] ?? 'out');

if (!existsSync(out)) {
  console.error(`Missing ${out}. Run the build first.`);
  process.exit(1);
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(out);
const oversized = files.filter((f) => statSync(f).size > MAX_FILE_BYTES);
const maps = files.filter((f) => f.endsWith('.map'));
const problems: string[] = [];
if (files.length > MAX_FILES) problems.push(`${files.length} files (limit ${MAX_FILES})`);
for (const f of oversized) problems.push(`oversized: ${relative(out, f)}`);
for (const f of maps) problems.push(`source map: ${relative(out, f)}`);

if (problems.length > 0) {
  console.error(`check-files FAILED:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-files OK: ${files.length}/${MAX_FILES} files, 0 oversized, 0 .map files.`);
