'use client';

import type { ShellLinkProps } from '@chirag127/layout';
import Link from 'next/link';

/**
 * Routes owned by the root `oriz-in` Worker. Everything else under oriz.in (the 10 tool apps and
 * 16 blog hubs) is a separate Cloudflare Worker build, so links to them must be plain `<a>` tags
 * (full page load, no cross-Worker Next.js RSC prefetch). `/blog/` is served by this Worker but built by
 * oriz-guides (copied into out/blog/), so it is a separate Next.js build and gets a plain `<a>` too.
 */
const ROOT_EXACT = new Set([
  '/',
  '/tools/',
  '/data/',
  '/settings/',
  '/settings/ai/',
  '/help/',
  '/help/glossary/',
  '/about/',
  '/privacy/',
  '/terms/',
  '/legal/',
  '/support/',
  '/contact/',
]);

const ROOT_PREFIXES = ['/data/', '/legal/', '/help/', '/settings/'] as const;

export function isLocalRootRoute(href: string): boolean {
  if (!href.startsWith('/') || href.startsWith('//')) return false;
  const path = href.split(/[?#]/, 1)[0] ?? '/';
  const normalized = path.endsWith('/') || /\.[a-z0-9]+$/i.test(path) ? path : `${path}/`;
  if (/\.(json|csv|xml|txt|svg|png|webmanifest)$/i.test(normalized)) return false;
  if (ROOT_EXACT.has(normalized)) return true;
  return ROOT_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function SmartLink({ href, children, ...rest }: ShellLinkProps) {
  if (isLocalRootRoute(href)) {
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
