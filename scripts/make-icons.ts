// Generates Clear Paper brand icons and default Open Graph image into public/.
// Palette from Clear Paper tokens.json: canvas #FAF7F0, surface #F1EBDD,
// primary #0A3C8C, text #1A1713, border #5C5346.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const PUBLIC_DIR = resolve(process.cwd(), 'public');
mkdirSync(PUBLIC_DIR, { recursive: true });

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Oriz">
  <rect width="64" height="64" rx="10" fill="#FAF7F0"/>
  <rect x="4" y="4" width="56" height="56" rx="8" fill="none" stroke="#0A3C8C" stroke-width="5"/>
  <circle cx="32" cy="32" r="15" fill="none" stroke="#0A3C8C" stroke-width="7"/>
</svg>
`;

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#FAF7F0"/>
  <rect x="36" y="36" width="440" height="440" rx="56" fill="#F1EBDD" stroke="#0A3C8C" stroke-width="24"/>
  <circle cx="256" cy="256" r="118" fill="none" stroke="#0A3C8C" stroke-width="44"/>
</svg>
`;

const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#FAF7F0"/>
  <circle cx="256" cy="256" r="110" fill="none" stroke="#0A3C8C" stroke-width="44"/>
</svg>
`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FAF7F0"/>
  <rect x="48" y="48" width="1104" height="534" rx="16" fill="#F1EBDD" stroke="#5C5346" stroke-width="4"/>
  <rect x="48" y="48" width="16" height="534" fill="#0A3C8C"/>
  <circle cx="152" cy="176" r="44" fill="none" stroke="#0A3C8C" stroke-width="18"/>
  <text x="232" y="198" font-family="Verdana, sans-serif" font-size="68" font-weight="700" fill="#1A1713">oriz.in</text>
  <text x="108" y="320" font-family="Verdana, sans-serif" font-size="44" font-weight="700" fill="#1A1713">Free tools, guides, data and cards for India</text>
  <text x="108" y="400" font-family="Verdana, sans-serif" font-size="30" fill="#3D372F">Fast, readable, privacy-first utilities on the open web.</text>
</svg>
`;

writeFileSync(join(PUBLIC_DIR, 'favicon.svg'), faviconSvg);

await sharp(Buffer.from(iconSvg)).resize(192, 192).png().toFile(join(PUBLIC_DIR, 'pwa-192.png'));
await sharp(Buffer.from(iconSvg)).resize(512, 512).png().toFile(join(PUBLIC_DIR, 'pwa-512.png'));
await sharp(Buffer.from(maskableSvg)).resize(512, 512).png().toFile(join(PUBLIC_DIR, 'pwa-512-maskable.png'));
await sharp(Buffer.from(ogSvg)).resize(1200, 630).png().toFile(join(PUBLIC_DIR, 'og-default.png'));

console.log('Generated public/favicon.svg, pwa-192.png, pwa-512.png, pwa-512-maskable.png, og-default.png');
