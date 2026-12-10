---
type: Index
title: oriz-in knowledge index
updated: 2026-12-10
---

# oriz-in knowledge

- Stack: Astro 7.4.14 static, @vite-pwa/astro 2.0.5 (named export `AstroPWAIntegration`),
  Pagefind 1.6.0 Component UI, one Cloudflare Worker with static assets only.
  Source: research notes of 2026-12-09 (stack.md, analytics-logging.md), npm registry.
- Decisions (2026-12-09): no Worker code beyond static assets, no site-owned AI keys, English only.
- UI (2026-12-10, replaces Clear Paper): shadcn/ui default theme on Tailwind CSS v4, light and dark.
  Details: [ui-stack.md](ui-stack.md).
- Limits guarded by `scripts/check-dist.ts`: 18,000 files (Cloudflare Free cap 20,000),
  25 MiB per file. Source: <https://developers.cloudflare.com/workers/static-assets/>
- Consent: own banner (`src/components/ConsentBanner.astro`), shown as a card fixed to the bottom of
  the screen, never a modal. GA4 Consent Mode v2 defaults denied, Clarity `consentv2`, PostHog only
  after consent, GPC honoured.
- Folder contract and commands: see `../AGENTS.md`.
