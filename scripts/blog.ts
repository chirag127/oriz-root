// Serves /blog/ and /blog/rss.xml from this Worker without a new Worker or route: builds the oriz-guides site
// (basePath /blog, so its assets live under /blog/_next/) and copies its output into out/blog/.
// The oriz-guides checkout is $ORIZ_GUIDES_DIR (default ../oriz-guides) with its dependencies installed.
// It builds from the committed snapshot data/blog-feed.json, so the hub submodules are not needed.
// Usage: node scripts/blog.ts   (runs after next build and before Pagefind)
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const guides = resolve(process.cwd(), process.env.ORIZ_GUIDES_DIR?.trim() || '../oriz-guides');
const out = resolve(process.cwd(), 'out');
const target = join(out, 'blog');

if (!existsSync(out)) {
  console.error('Missing out/. Run next build first.');
  process.exit(1);
}
if (!existsSync(join(guides, 'node_modules'))) {
  console.error(`Missing ${guides}/node_modules. Run: pnpm install --frozen-lockfile --dir ${guides}`);
  process.exit(1);
}
if (existsSync(target)) {
  console.error('out/blog/ already exists: /blog/ must come only from oriz-guides.');
  process.exit(1);
}

execFileSync('pnpm', ['run', 'build'], {
  cwd: guides,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const built = join(guides, 'site', 'out');
for (const file of ['index.html', 'rss.xml']) {
  if (!existsSync(join(built, file))) {
    console.error(`oriz-guides build has no site/out/${file}.`);
    process.exit(1);
  }
}
// The root site's own 404 page answers every missing path, so the guides 404 files are left out.
const SKIP = new Set(['404.html', '404', '_not-found']);
cpSync(built, target, {
  recursive: true,
  filter: (src) => {
    const rel = src.slice(built.length + 1).split(/[\\/]/)[0] ?? '';
    return !SKIP.has(rel);
  },
});
rmSync(join(target, '404.html'), { force: true });
console.log(`blog: copied oriz-guides site/out into out/blog/ (index.html, rss.xml, _next assets).`);
