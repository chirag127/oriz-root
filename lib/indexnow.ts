// IndexNow (free, no account): tells Bing, Yandex, Seznam and other engines which URLs changed.
// The key is public by design: it is served as https://oriz.in/<key>.txt from public/.
// Spec: https://www.indexnow.org/documentation

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_MAX_URLS = 10_000;
const KEY_FILE = /^([a-f0-9]{32})\.txt$/;

/** Finds the key from a public/ file list: exactly one <32 hex>.txt file whose body is the key. */
export function findIndexNowKey(files: readonly { name: string; body: string }[]): string {
  const keys = files.flatMap((f) => {
    const m = KEY_FILE.exec(f.name);
    return m && f.body.trim() === m[1] ? [m[1]] : [];
  });
  if (keys.length !== 1)
    throw new Error(`Expected exactly one IndexNow key file in public/, found ${keys.length}.`);
  return keys[0] as string;
}

/** Pulls <loc> values from a sitemap and keeps only URLs on the given host. */
export function sitemapLocs(xml: string, host: string): string[] {
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => (m[1] as string).trim());
  return [...new Set(urls)].filter((u) => new URL(u).host === host);
}

export interface IndexNowBody {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

export function buildIndexNowBody(siteUrl: string, key: string, urls: readonly string[]): IndexNowBody {
  if (urls.length === 0) throw new Error('No URLs to submit.');
  if (urls.length > INDEXNOW_MAX_URLS) throw new Error(`IndexNow takes at most ${INDEXNOW_MAX_URLS} URLs.`);
  const site = new URL(siteUrl);
  return { host: site.host, key, keyLocation: `${site.origin}/${key}.txt`, urlList: [...urls] };
}
