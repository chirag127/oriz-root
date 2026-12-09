// Copies the generated Clear Paper build artifacts into vendor/clear-paper/.
// Usage: node scripts/sync-clear-paper.ts [path-to-clear-paper-checkout]
// Default source: ../clear-paper (the sibling checkout in the workspace).
// Never edit the copied files; change Clear Paper upstream and sync again.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const source = resolve(process.argv[2] ?? join(process.cwd(), '..', 'clear-paper'));
const target = resolve(process.cwd(), 'vendor', 'clear-paper');

const files: Array<[string, string]> = [
  [join(source, 'web', 'clear-paper.css'), join(target, 'clear-paper.css')],
  [join(source, 'stylelint', 'clear-paper.json'), join(target, 'stylelint.json')],
];

for (const [from] of files) {
  if (!existsSync(from)) {
    console.error(`Missing ${from}. Pass the Clear Paper checkout path as the first argument.`);
    process.exit(1);
  }
}

mkdirSync(target, { recursive: true });
for (const [from, to] of files) copyFileSync(from, to);

const header = readFileSync(join(target, 'clear-paper.css'), 'utf8').slice(0, 200);
const version = /Clear Paper (\d+\.\d+\.\d+)/.exec(header)?.[1];
if (!version) {
  console.error('Could not read the Clear Paper version from the CSS header.');
  process.exit(1);
}

writeFileSync(
  join(target, 'SOURCE.md'),
  [
    '# Clear Paper vendor copy',
    '',
    `- Version: ${version}`,
    '- Source: https://github.com/chirag127/clear-paper (`web/clear-paper.css`, `stylelint/clear-paper.json`)',
    '- Licence: MIT',
    '- Update: `npm run sync:clear-paper` from a checkout next to this repo. Do not edit these files by hand.',
    '',
  ].join('\n'),
);
console.log(`synced Clear Paper ${version} into vendor/clear-paper`);
