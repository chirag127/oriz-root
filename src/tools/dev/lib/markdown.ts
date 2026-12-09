/**
 * Small, safe Markdown to HTML renderer (CommonMark-like subset plus GFM tables and strikethrough).
 * All text is HTML-escaped; raw HTML is shown as text; links allow only http, https, mailto
 * and relative URLs. The output is safe to insert with innerHTML.
 */

export interface MarkdownOptions {
  /** Added to every heading level (capped at 6), so a preview does not add a second H1. */
  readonly headingOffset?: number;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, ch => ESCAPES[ch] ?? ch);
}

export function sanitizeUrl(raw: string): string | null {
  const url = raw.trim();
  if (url === '') return null;
  // eslint-disable-next-line no-control-regex
  const probe = url.replace(/[\u0000- \u007f]/g, '').toLowerCase();
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(probe);
  if (scheme) return ['http', 'https', 'mailto'].includes(scheme[1] ?? '') ? url : null;
  return url;
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

function link(href: string, inner: string): string {
  const external = /^https?:/i.test(href);
  return `<a href="${escapeHtml(href)}"${external ? ' rel="noopener noreferrer nofollow ugc"' : ''}>${inner}</a>`;
}

export function renderInline(src: string): string {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    const prev = i > 0 ? (src[i - 1] ?? '') : '';
    let m: RegExpExecArray | null;

    if ((m = /^(`+)([\s\S]*?[^`])\1(?!`)/.exec(rest))) {
      out += `<code>${escapeHtml((m[2] ?? '').trim())}</code>`;
      i += m[0].length;
      continue;
    }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/.exec(rest))) {
      const href = sanitizeUrl(m[2] ?? '');
      out += href ? link(href, `Image: ${escapeHtml(m[1] || 'untitled')}`) : escapeHtml(m[1] ?? '');
      i += m[0].length;
      continue;
    }
    if ((m = /^\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/.exec(rest))) {
      const href = sanitizeUrl(m[2] ?? '');
      const inner = renderInline(m[1] ?? '');
      out += href ? link(href, inner) : inner;
      i += m[0].length;
      continue;
    }
    if ((m = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(rest))) {
      const href = sanitizeUrl(m[1] ?? '');
      out += href ? link(href, escapeHtml(m[1] ?? '')) : escapeHtml(m[0]);
      i += m[0].length;
      continue;
    }
    if ((m = /^(\*\*|__)(?=\S)([\s\S]*?\S)\1/.exec(rest)) && (m[1] === '**' || !WORD_CHAR.test(prev))) {
      out += `<strong>${renderInline(m[2] ?? '')}</strong>`;
      i += m[0].length;
      continue;
    }
    if ((m = /^~~(?=\S)([\s\S]*?\S)~~/.exec(rest))) {
      out += `<del>${renderInline(m[1] ?? '')}</del>`;
      i += m[0].length;
      continue;
    }
    if ((m = /^(\*|_)(?=[^\s*_])([\s\S]*?[^\s\\])\1(?!\1)/.exec(rest)) && (m[1] === '*' || !WORD_CHAR.test(prev))) {
      out += `<em>${renderInline(m[2] ?? '')}</em>`;
      i += m[0].length;
      continue;
    }
    if (rest.startsWith('\\') && /^[\\`*_{}[\]()#+\-.!~>|]$/.test(rest[1] ?? '')) {
      out += escapeHtml(rest[1] ?? '');
      i += 2;
      continue;
    }
    out += escapeHtml(src[i] ?? '');
    i += 1;
  }
  return out;
}

function renderLines(lines: readonly string[]): string {
  return lines
    .map((line, idx) => {
      const hardBreak = idx < lines.length - 1 && / {2,}$/.test(line);
      return renderInline(line.trim()) + (hardBreak ? '<br>' : '');
    })
    .join('\n');
}

const FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^\s{0,3}>/;
const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

function isBlockStart(line: string): boolean {
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || LIST_ITEM.test(line);
}

function splitRow(line: string): string[] {
  const trimmed = line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

function renderBlocks(lines: readonly string[], offset: number): string {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1] ?? '```';
      const lang = fence[2] ?? '';
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith(marker)) {
        body.push(lines[i] ?? '');
        i += 1;
      }
      i += 1;
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      out.push(`<pre><code${cls}>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = Math.min(6, (heading[1] ?? '#').length + offset);
      out.push(`<h${level}>${renderInline(heading[2] ?? '')}</h${level}>`);
      i += 1;
      continue;
    }

    if (RULE.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i] ?? '')) {
        quote.push((lines[i] ?? '').replace(/^\s{0,3}>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote>${renderBlocks(quote, offset)}</blockquote>`);
      continue;
    }

    const first = LIST_ITEM.exec(line);
    if (first) {
      const ordered = /\d/.test(first[2] ?? '');
      const items: string[][] = [];
      while (i < lines.length) {
        const current = lines[i] ?? '';
        const lm = LIST_ITEM.exec(current);
        if (lm && /\d/.test(lm[2] ?? '') === ordered && (lm[1] ?? '').length < 2) {
          items.push([lm[3] ?? '']);
          i += 1;
        } else if (items.length > 0 && current.trim() !== '' && /^\s+/.test(current)) {
          items[items.length - 1]?.push(current.trim());
          i += 1;
        } else {
          break;
        }
      }
      const tag = ordered ? 'ol' : 'ul';
      const start = ordered ? Number.parseInt(first[2] ?? '1', 10) : 1;
      const startAttr = ordered && start !== 1 ? ` start="${start}"` : '';
      out.push(`<${tag}${startAttr}>${items.map(item => `<li>${renderLines(item)}</li>`).join('')}</${tag}>`);
      continue;
    }

    if (line.includes('|') && TABLE_SEP.test(lines[i + 1] ?? '')) {
      const headers = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim() !== '') {
        rows.push(splitRow(lines[i] ?? ''));
        i += 1;
      }
      const head = headers.map(h => `<th scope="col">${renderInline(h)}</th>`).join('');
      const body = rows
        .map(
          row =>
            `<tr>${headers
              .map((h, idx) => `<td data-label="${escapeHtml(h)}">${renderInline(row[idx] ?? '')}</td>`)
              .join('')}</tr>`,
        )
        .join('');
      out.push(`<table class="table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
      continue;
    }

    const para: string[] = [line];
    i += 1;
    while (i < lines.length && (lines[i] ?? '').trim() !== '' && !isBlockStart(lines[i] ?? '')) {
      para.push(lines[i] ?? '');
      i += 1;
    }
    out.push(`<p>${renderLines(para)}</p>`);
  }
  return out.join('\n');
}

export function renderMarkdown(markdown: string, options: MarkdownOptions = {}): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  return renderBlocks(lines, Math.max(0, options.headingOffset ?? 0));
}
