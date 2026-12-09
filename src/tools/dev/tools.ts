/** Developer tools registry entries. Re-exported from src/tools/registry.ts. */

export interface DevToolInfo {
  readonly group: 'dev';
  readonly groupLabel: 'Developer tools';
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly keywords: readonly string[];
  /** Plain-text note shown under the tool: what it does and what it does not do. */
  readonly about: string;
}

function tool(
  slug: string,
  title: string,
  description: string,
  keywords: readonly string[],
  about: string,
): DevToolInfo {
  return {
    group: 'dev',
    groupLabel: 'Developer tools',
    slug,
    title,
    description,
    href: `/tools/dev/${slug}/`,
    keywords,
    about,
  };
}

export const DEV_TOOLS: readonly DevToolInfo[] = [
  tool(
    'json-formatter',
    'JSON formatter and validator',
    'Format, minify and validate JSON, with the line and column of any error.',
    ['json', 'format', 'minify', 'validate'],
    'Uses the JSON parser built into your browser, so the rules are the same as JSON.parse in JavaScript. Comments and trailing commas are not valid JSON and are reported as errors.',
  ),
  tool(
    'json-converter',
    'JSON to CSV and YAML converter',
    'Convert JSON to CSV or YAML, and CSV or YAML back to JSON.',
    ['json', 'csv', 'yaml', 'convert'],
    'Nested objects become dotted column names in CSV, such as address.city. Arrays inside a row are kept as JSON text. CSV values are always read back as text.',
  ),
  tool(
    'yaml-validator',
    'YAML validator',
    'Check YAML syntax, see the line of any error, and convert it to JSON.',
    ['yaml', 'yml', 'validate', 'config'],
    'Supports the YAML most config files use: mappings, lists, quoted and plain values, block text with | and >, inline [ ] and { }, and comments. Anchors, aliases, tags and multiple documents are reported as not supported rather than guessed.',
  ),
  tool(
    'regex-tester',
    'Regex tester',
    'Test JavaScript regular expressions and see every match, capture group and replacement.',
    ['regex', 'regexp', 'pattern', 'replace'],
    'Uses the JavaScript regular expression engine in your browser. A badly written pattern can be very slow on long text, so the test runs only when you press the button.',
  ),
  tool(
    'text-diff',
    'Text diff checker',
    'Compare two texts line by line and see what was added and removed.',
    ['diff', 'compare', 'text', 'changes'],
    'Compares whole lines using the longest common subsequence method. Added lines are marked with a plus sign and removed lines with a minus sign.',
  ),
  tool(
    'hash-generator',
    'Hash generator',
    'Make MD5, SHA-1, SHA-256 and SHA-512 hashes of text or a file, and check a checksum.',
    ['hash', 'sha256', 'sha512', 'md5', 'checksum'],
    'SHA hashes use the Web Crypto API in your browser. MD5 and SHA-1 are broken for security use; use them only to check downloads against a published checksum.',
  ),
  tool(
    'encoder-decoder',
    'Base64, URL and HTML encoder',
    'Encode and decode Base64, Base64URL, URL text and HTML entities.',
    ['base64', 'url', 'html', 'encode', 'decode'],
    'Text is treated as UTF-8, so Hindi, Odia and emoji encode correctly. Encoding is not encryption: anyone can decode it.',
  ),
  tool(
    'jwt-decoder',
    'JWT decoder',
    'Read the header and payload of a JSON Web Token and check when it expires.',
    ['jwt', 'token', 'claims', 'decode'],
    'Decoding does not check the signature, so it cannot tell you whether a token is genuine. The token never leaves this page.',
  ),
  tool(
    'uuid-generator',
    'UUID generator',
    'Make random UUID version 4 or time-ordered version 7 IDs, and check any UUID.',
    ['uuid', 'guid', 'v4', 'v7'],
    'IDs are made with the secure random number generator in your browser, following RFC 9562.',
  ),
  tool(
    'timestamp-converter',
    'Unix timestamp converter',
    'Convert Unix timestamps in seconds or milliseconds to dates in UTC and IST, and back.',
    ['timestamp', 'epoch', 'unix', 'ist', 'utc'],
    'Indian Standard Time is UTC+05:30 all year, with no daylight saving time. Numbers of 11 or more digits are read as milliseconds unless you choose a unit.',
  ),
  tool(
    'case-converter',
    'Case converter',
    'Convert text to camelCase, PascalCase, snake_case, kebab-case, Title Case and more.',
    ['case', 'camel', 'snake', 'kebab', 'title'],
    'Words are split at spaces, punctuation and changes from lower to upper case, so XMLHttpRequest becomes xml_http_request. Each line is converted on its own.',
  ),
  tool(
    'qr-generator',
    'QR code generator',
    'Make a QR code for a link, text or Wi-Fi network and download it as SVG or PNG.',
    ['qr', 'qrcode', 'wifi', 'svg', 'png'],
    'The QR code is drawn in your browser. Wi-Fi codes use the WIFI: format that Android and iPhone cameras read. Test the code with your phone before printing it.',
  ),
  tool(
    'colour-converter',
    'Colour converter and contrast checker',
    'Convert HEX, RGB, HSL, HSV and CMYK colours and check WCAG 2.2 contrast.',
    ['color', 'colour', 'hex', 'rgb', 'hsl', 'contrast', 'wcag'],
    'Contrast uses the WCAG 2.2 relative luminance formula. The ratio is never rounded up, so 6.99 to 1 fails a 7 to 1 rule. CMYK values are a simple formula, not a print colour profile.',
  ),
  tool(
    'markdown-preview',
    'Markdown preview',
    'Write Markdown, see it rendered, and copy or download the HTML.',
    ['markdown', 'md', 'html', 'preview'],
    'Supports headings, paragraphs, bold, italic, strikethrough, links, lists, quotes, code, tables and rules. Raw HTML is shown as text and unsafe links are removed, so the preview cannot run scripts.',
  ),
  tool(
    'cron-explainer',
    'Cron expression explainer',
    'Explain a 5-field cron expression in plain English and list the next run times.',
    ['cron', 'crontab', 'schedule'],
    'Follows standard Unix cron: minute, hour, day of month, month and day of week. When both day fields are set, a run happens when either one matches, as in Vixie cron.',
  ),
  tool(
    'word-counter',
    'Word and character counter',
    'Count words, characters, sentences, paragraphs, lines and UTF-8 bytes.',
    ['word', 'character', 'count', 'reading time'],
    'Words and sentences are counted with the text segmenter in your browser, which also handles Hindi and Odia. Reading time assumes 200 words a minute and speaking time 130.',
  ),
];

export function getDevTool(slug: string): DevToolInfo {
  const found = DEV_TOOLS.find(entry => entry.slug === slug);
  if (!found) throw new Error(`Unknown dev tool: ${slug}`);
  return found;
}
