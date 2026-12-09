import { describe, expect, it } from 'vitest';
import { convertCase } from './case';
import { contrastChecks, contrastRatio, formatRatio, parseColor, toHex } from './color';
import { describeCron, nextRuns, parseCron } from './cron';
import { diffLines } from './diff';
import { decodeBase64, decodeHtml, decodeUrl, encodeBase64, encodeHtml } from './encode';
import { computeHashes, md5 } from './hash';
import { csvToJson, jsonToCsv, jsonToYaml, validateAndFormatJson } from './json';
import { decodeJwt } from './jwt';
import { renderMarkdown } from './markdown';
import { buildWifiPayload } from './qr';
import { runRegexTest } from './regex';
import { textStats } from './text-stats';
import { parseTimestampInput, toOffsetIso, wallTimeToMs } from './timestamp';
import { inspectUuid, uuidV4, uuidV7 } from './uuid';
import { parseYaml, stringifyYaml } from './yaml';
import { DEV_TOOLS } from '../tools';

describe('dev tools registry', () => {
  it('has 16 tools with unique slugs and trailing-slash links', () => {
    expect(DEV_TOOLS).toHaveLength(16);
    expect(new Set(DEV_TOOLS.map(t => t.slug)).size).toBe(16);
    for (const t of DEV_TOOLS) expect(t.href).toBe(`/tools/dev/${t.slug}/`);
  });
});

describe('json', () => {
  it('formats and minifies', () => {
    const r = validateAndFormatJson('{"a":[1,2]}');
    expect(r.ok && r.formatted).toBe('{\n  "a": [\n    1,\n    2\n  ]\n}');
    expect(r.ok && r.minified).toBe('{"a":[1,2]}');
  });
  it('reports the line of an error', () => {
    const r = validateAndFormatJson('{\n  "a": 1,\n}');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.line).toBe(3);
  });
  it('converts to and from CSV', () => {
    expect(jsonToCsv('[{"a":1,"b":{"c":"x,y"}},{"a":2}]')).toEqual({ ok: true, output: 'a,b.c\n1,"x,y"\n2,' });
    const back = csvToJson('a,b\n1,"x ""q"", y"');
    expect(back.ok && JSON.parse(back.output)).toEqual([{ a: '1', b: 'x "q", y' }]);
  });
  it('converts JSON to YAML', () => {
    expect(jsonToYaml('{"a":1,"b":["x"]}')).toEqual({ ok: true, output: 'a: 1\nb:\n  - x\n' });
  });
});

describe('yaml', () => {
  it('parses a typical config', () => {
    const src = [
      'name: oriz',
      'version: 1.2',
      'enabled: true',
      'empty:',
      'tags: [a, "b c"]',
      'nested:',
      '  key: value # comment',
      '  list:',
      '    - one',
      '    - two: 2',
      '      three: 3',
      '  same:',
      '  - x',
      '  - y',
      'text: |',
      '  line 1',
      '  line 2',
      'folded: >-',
      '  a',
      '  b',
    ].join('\n');
    expect(parseYaml(src)).toEqual({
      ok: true,
      value: {
        name: 'oriz',
        version: 1.2,
        enabled: true,
        empty: null,
        tags: ['a', 'b c'],
        nested: { key: 'value', list: ['one', { two: 2, three: 3 }], same: ['x', 'y'] },
        text: 'line 1\nline 2\n',
        folded: 'a b',
      },
    });
  });
  it('reports errors with line numbers', () => {
    expect(parseYaml('a: 1\na: 2')).toMatchObject({ ok: false, line: 2 });
    expect(parseYaml('a:\n\tb: 1')).toMatchObject({ ok: false, line: 2 });
    expect(parseYaml('a: "open')).toMatchObject({ ok: false, line: 1 });
    expect(parseYaml('a: &x 1')).toMatchObject({ ok: false, line: 1 });
    expect(parseYaml('a: 1\n---\nb: 2')).toMatchObject({ ok: false, line: 2 });
    expect(parseYaml('a: 1\n   b: 2')).toMatchObject({ ok: false, line: 2 });
  });
  it('round-trips tricky values through stringify', () => {
    const value = {
      'a b': 'x: y',
      n: '123',
      list: [{ k: 'v', z: [1, 2] }, [], 'yes', [3, 4]],
      e: {},
      multi: 'l1\nl2',
      dash: '- item',
      hash: 'a #b',
      'first-name': 'Asha',
      url: 'https://oriz.in/',
    };
    expect(parseYaml(stringifyYaml(value))).toEqual({ ok: true, value });
  });
});

describe('regex', () => {
  it('finds matches and replaces', () => {
    const r = runRegexTest('(\\d+)', 'g', 'a1b22', '#');
    expect(r.ok && r.matches.map(m => m.match)).toEqual(['1', '22']);
    expect(r.ok && r.replaced).toBe('a#b#');
  });
  it('reads named groups and handles empty matches', () => {
    const r = runRegexTest('(?<y>\\d{4})', '', 'in 2025', undefined);
    expect(r.ok && r.matches[0]?.namedGroups).toEqual({ y: '2025' });
    const empty = runRegexTest('x*', 'g', 'ab');
    expect(empty.ok && empty.matches.length).toBe(3);
  });
  it('rejects bad patterns and flags', () => {
    expect(runRegexTest('(', 'g', '').ok).toBe(false);
    expect(runRegexTest('a', 'z', '').ok).toBe(false);
  });
});

describe('diff', () => {
  it('counts added and removed lines', () => {
    const r = diffLines('a\nb\nc', 'a\nc\nd');
    expect([r.added, r.removed, r.unchanged]).toEqual([1, 1, 2]);
    expect(r.lines.map(l => l.kind)).toEqual(['equal', 'del', 'equal', 'add']);
  });
  it('can ignore surrounding spaces', () => {
    expect(diffLines('a ', ' a', true).added).toBe(0);
  });
});

describe('hash', () => {
  it('matches RFC 1321 MD5 test vectors', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(md5('message digest')).toBe('f96b697d7cb7938d525a2f31aaf161d0');
    expect(md5('1234567890'.repeat(8))).toBe('57edf4a22be3c955ac49da2e2107b67a');
  });
  it('matches FIPS 180 SHA test vectors for "abc"', async () => {
    const h = await computeHashes('abc');
    expect(h.sha1).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(h.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(h.sha512).toBe(
      'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    );
  });
});

describe('encode', () => {
  it('round-trips UTF-8 Base64 and Base64URL', () => {
    expect(encodeBase64('hello')).toBe('aGVsbG8=');
    for (const urlSafe of [false, true]) {
      const enc = encodeBase64('नमस्ते ଓଡ଼ିଆ 😀', urlSafe);
      expect(decodeBase64(enc)).toEqual({ ok: true, output: 'नमस्ते ଓଡ଼ିଆ 😀' });
    }
    expect(decodeBase64('aGVsbG8')).toEqual({ ok: true, output: 'hello' });
    expect(decodeBase64('***').ok).toBe(false);
  });
  it('handles URL and HTML text', () => {
    expect(decodeUrl('a%20b+c')).toEqual({ ok: true, output: 'a b c' });
    expect(decodeUrl('%E0%A4').ok).toBe(false);
    expect(encodeHtml('<a href="x">')).toBe('&lt;a href=&quot;x&quot;&gt;');
    expect(decodeHtml('&#x1F600;&amp;&copy;&bogus;')).toBe('😀&©&bogus;');
  });
});

describe('jwt', () => {
  const make = (header: object, payload: object) =>
    `${encodeBase64(JSON.stringify(header), true)}.${encodeBase64(JSON.stringify(payload), true)}.sig`;
  it('decodes claims and expiry', () => {
    const token = make({ alg: 'HS256' }, { sub: 'x', exp: 1000 });
    const before = decodeJwt(`Bearer ${token}`, 999_000);
    expect(before.ok && before.expired).toBe(false);
    const after = decodeJwt(token, 1_000_000);
    expect(after.ok && after.expired).toBe(true);
    expect(after.ok && after.times[0]?.iso).toBe('1970-01-01T00:16:40.000Z');
  });
  it('warns on alg none and rejects bad tokens', () => {
    const r = decodeJwt(make({ alg: 'none' }, {}), 0);
    expect(r.ok && r.warnings.length).toBe(1);
    expect(decodeJwt('a.b', 0).ok).toBe(false);
    expect(decodeJwt('a.b.c.d.e', 0).ok).toBe(false);
  });
});

describe('uuid', () => {
  const fixed = (n: number) => new Uint8Array(n).fill(0xff);
  it('sets version and variant bits', () => {
    expect(uuidV4(fixed)).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    const v7 = uuidV7(1735689600000, fixed);
    expect(inspectUuid(v7)).toMatchObject({ ok: true, version: 7, timestampMs: 1735689600000 });
    expect(inspectUuid(uuidV4())).toMatchObject({ ok: true, version: 4, variant: 'RFC 9562' });
  });
  it('accepts braces and urn forms and rejects junk', () => {
    expect(inspectUuid('{00000000-0000-0000-0000-000000000000}')).toMatchObject({ ok: true, version: 0 });
    expect(inspectUuid('urn:uuid:FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF')).toMatchObject({ ok: true });
    expect(inspectUuid('not-a-uuid').ok).toBe(false);
  });
});

describe('timestamp', () => {
  it('detects seconds and milliseconds', () => {
    expect(parseTimestampInput('1735689600')).toEqual({ ok: true, ms: 1735689600000, detected: 'seconds' });
    expect(parseTimestampInput('1735689600000')).toEqual({ ok: true, ms: 1735689600000, detected: 'milliseconds' });
    expect(parseTimestampInput('1735689600', 'ms')).toMatchObject({ ms: 1735689600 });
    expect(parseTimestampInput('nope').ok).toBe(false);
  });
  it('formats IST and reads wall time', () => {
    expect(toOffsetIso(1735689600000, 330)).toBe('2025-01-01T05:30:00+05:30');
    expect(toOffsetIso(1735689600000, 0)).toBe('2025-01-01T00:00:00Z');
    expect(wallTimeToMs('2025-01-01T05:30', 330)).toBe(1735689600000);
    expect(wallTimeToMs('bad', 0)).toBeNull();
  });
});

describe('case', () => {
  it('converts between cases', () => {
    expect(convertCase('XMLHttpRequest', 'snake')).toBe('xml_http_request');
    expect(convertCase('hello world', 'camel')).toBe('helloWorld');
    expect(convertCase('Hello_World', 'kebab')).toBe('hello-world');
    expect(convertCase('my var', 'constant')).toBe('MY_VAR');
    expect(convertCase('the quick brown', 'title')).toBe('The Quick Brown');
    expect(convertCase('one. two', 'sentence')).toBe('One. Two');
  });
});

describe('text stats', () => {
  it('counts words, sentences and bytes', () => {
    const s = textStats('Hello world. This is Oriz.\n\nSecond paragraph.');
    expect(s.words).toBe(7);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.lines).toBe(3);
    expect(textStats('हि').bytes).toBe(6);
    expect(textStats('').lines).toBe(0);
  });
});

describe('qr wifi payload', () => {
  it('escapes special characters', () => {
    expect(buildWifiPayload({ ssid: 'Home;Net', password: 'p:ss', security: 'WPA', hidden: false })).toBe(
      'WIFI:T:WPA;S:Home\\;Net;P:p\\:ss;;',
    );
    expect(buildWifiPayload({ ssid: 'Open', password: 'x', security: 'nopass', hidden: true })).toBe(
      'WIFI:T:nopass;S:Open;H:true;;',
    );
    expect(() => buildWifiPayload({ ssid: '', password: '', security: 'WPA', hidden: false })).toThrow();
  });
});

describe('colour', () => {
  it('parses and converts', () => {
    expect(toHex(parseColor('rgb(10, 60, 140)')!)).toBe('#0A3C8C');
    expect(toHex(parseColor('hsl(0 100% 50%)')!)).toBe('#FF0000');
    expect(toHex(parseColor('#abc')!)).toBe('#AABBCC');
    expect(parseColor('banana')).toBeNull();
  });
  it('computes WCAG contrast and never rounds up', () => {
    const black = parseColor('#000')!;
    const white = parseColor('#fff')!;
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(formatRatio(6.999)).toBe('6.99');
    expect(contrastChecks(6.999).find(c => c.level === 'AAA' && c.required === 7)?.pass).toBe(false);
    expect(contrastRatio(parseColor('#1A1713')!, parseColor('#FAF7F0')!)).toBeGreaterThanOrEqual(7);
  });
});

describe('markdown', () => {
  it('renders blocks and escapes HTML', () => {
    const html = renderMarkdown('# Hi\n\n**b** and *i* <script>alert(1)</script>');
    expect(html).toContain('<h1>Hi</h1>');
    expect(html).toContain('<strong>b</strong> and <em>i</em>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(renderMarkdown('# Hi', { headingOffset: 1 })).toBe('<h2>Hi</h2>');
  });
  it('drops unsafe links and renders tables and lists', () => {
    expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('href');
    expect(renderMarkdown('[x](https://oriz.in/)')).toContain('href="https://oriz.in/"');
    expect(renderMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |')).toContain('<td data-label="a">1</td>');
    expect(renderMarkdown('- one\n- two')).toBe('<ul><li>one</li><li>two</li></ul>');
  });
});

describe('cron', () => {
  it('explains common expressions', () => {
    const r = parseCron('*/15 9-17 * * 1-5');
    expect(r.ok && describeCron(r.schedule)).toBe(
      'Every 15 minutes, between 09:00 and 17:59, on Monday through Friday.',
    );
    const daily = parseCron('@daily');
    expect(daily.ok && describeCron(daily.schedule)).toBe('At 00:00.');
  });
  it('lists next runs in IST and applies the day OR rule', () => {
    const r = parseCron('*/15 9-17 * * 1-5');
    if (!r.ok) throw new Error(r.message);
    const runs = nextRuns(r.schedule, new Date('2025-01-01T00:00:00Z'), 2, 330);
    expect(runs.map(d => d.toISOString())).toEqual(['2025-01-01T03:30:00.000Z', '2025-01-01T03:45:00.000Z']);
    const or = parseCron('0 0 13 * 5');
    if (!or.ok) throw new Error(or.message);
    expect(nextRuns(or.schedule, new Date('2025-01-01T00:00:00Z'), 1, 0)[0]?.toISOString()).toBe(
      '2025-01-03T00:00:00.000Z',
    );
  });
  it('rejects bad input and finds no run for impossible dates', () => {
    expect(parseCron('* * *').ok).toBe(false);
    expect(parseCron('61 * * * *').ok).toBe(false);
    const feb = parseCron('0 0 30 2 *');
    expect(feb.ok && nextRuns(feb.schedule, new Date('2025-01-01T00:00:00Z'), 1, 0)).toEqual([]);
  });
});
