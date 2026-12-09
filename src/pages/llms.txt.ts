// llms.txt (llmstxt.org proposal), generated at build time from site config and the tool registry.
import type { APIRoute } from 'astro';
import { LEGAL_NAV, SITE } from '../lib/site';
import { SECTION_SUMMARIES, groupTools, loadToolDirectory, sectionDirectory } from '../lib/storefront';

export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL(SITE.url);
  const abs = (href: string): string => new URL(href, base).href;
  const lines: string[] = [`# ${SITE.name}`, '', `> ${SITE.tagline}`, ''];
  lines.push(
    'Oriz is a free, static site. Tools run in the browser. Facts cite official sources with dates.',
    'Content is educational only, not financial, tax or legal advice.',
    '',
    '## Sections',
    '',
  );
  for (const s of sectionDirectory()) lines.push(`- [${s.label}](${abs(s.href)}): ${s.summary}`);
  lines.push(`- [Plans](${abs('/plans/')}): ${SECTION_SUMMARIES.Plans ?? ''}`);
  for (const group of groupTools(loadToolDirectory())) {
    lines.push('', `## Tools: ${group.group}`, '');
    for (const t of group.tools)
      lines.push(`- [${t.title}](${abs(t.href)})${t.description ? `: ${t.description}` : ''}`);
  }
  lines.push('', '## Optional', '');
  for (const item of LEGAL_NAV) lines.push(`- [${item.label}](${abs(item.href)})`);
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
