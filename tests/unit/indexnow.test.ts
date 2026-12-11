import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildIndexNowBody, findIndexNowKey, sitemapLocs } from '@/lib/indexnow';

describe('indexnow', () => {
  it('finds exactly one key file in public/', () => {
    const dir = resolve(process.cwd(), 'public');
    const files = readdirSync(dir)
      .filter((n) => n.endsWith('.txt'))
      .map((name) => ({ name, body: readFileSync(join(dir, name), 'utf8') }));
    expect(findIndexNowKey(files)).toMatch(/^[a-f0-9]{32}$/);
  });

  it('rejects a key file whose body does not match its name', () => {
    expect(() => findIndexNowKey([{ name: `${'a'.repeat(32)}.txt`, body: 'b'.repeat(32) }])).toThrow();
  });

  it('keeps only same-host sitemap URLs, deduplicated', () => {
    const xml =
      '<urlset><url><loc>https://oriz.in/</loc></url><url><loc>https://oriz.in/</loc></url>' +
      '<url><loc>https://example.com/x/</loc></url></urlset>';
    expect(sitemapLocs(xml, 'oriz.in')).toEqual(['https://oriz.in/']);
  });

  it('builds the request body with the key location', () => {
    const key = 'c'.repeat(32);
    expect(buildIndexNowBody('https://oriz.in', key, ['https://oriz.in/'])).toEqual({
      host: 'oriz.in',
      key,
      keyLocation: `https://oriz.in/${key}.txt`,
      urlList: ['https://oriz.in/'],
    });
    expect(() => buildIndexNowBody('https://oriz.in', key, [])).toThrow();
  });
});
