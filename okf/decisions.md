---
type: Reference
description: Decisions behind the oriz.in root site rebuild (Next.js export, root Worker, cross-Worker links, sitemap index, datasets).
tags: [decisions, nextjs, cloudflare, sitemap]
generated:
  by: claude
  at: 2026-12-11
---

# Decisions

## Next.js 16 static export, rebuilt on a fresh tree (2026-12-11)

- Grill round 21: all public sites and the umbrella site are Next.js. The Astro tree was removed in one
  commit; git history keeps it. Old Astro tools (`src/tools`) and card JSON (`data/cards`) are source
  material for the app repos (`oriz-dev-tools`, `oriz-cards` and others), not this site.
- Pattern copied from `oriz-documents`: vendored `@chirag127/*` tarballs as `file:` deps, Biome,
  Vitest, budget script, RSC segment flattening in `scripts/postbuild.ts`.

## Root Worker, no basePath (2026-12-11)

- Worker `oriz-in` serves `out/` with assets only: no `main`, `run_worker_first` off,
  `not_found_handling: 404-page`. Finalize attaches the `oriz.in` Custom Domain; path routes for apps
  and hubs take precedence over it on the same hostname.
- No `assetPrefix`: this Worker owns `/_next/` at the root. App Workers use their own prefix or basePath.

## Links to other apps are plain anchors (2026-12-11)

- `components/shell/SmartLink.tsx` uses `next/link` only for routes this Worker owns. Every app and hub
  is a different Next.js build, so client navigation or RSC prefetch into them would 404.

## Sitemap index (2026-12-11)

- `/sitemap.xml` is a sitemap index: `/sitemap-root.xml` (this site) plus `<app>/sitemap.xml` for the
  10 apps and `/blog/<hub>/sitemap.xml` for the 16 hubs, built from `lib/site.ts`.
- `/settings/` pages are `noindex` and disallowed in `robots.txt`.

## Shared settings (2026-12-11)

- `/settings/` (section `#ai`) renders the full `AiSettingsPanel` from `@chirag127/ai-settings` 0.2.0 with one
  store per tab. All apps share the origin, so the same localStorage key controls AI everywhere.
  `/settings/ai/` is an old address that redirects to `/settings/#ai` and keeps the query string (OpenRouter
  PKCE returns). The OpenRouter callback is now `/settings/`.
- `lib/ai-features.ts` lists every runtime AI feature of the 10 apps (`<app>.<feature>` ids) for the
  privacy-per-feature list. Personal data, files and money details have a `no-log` floor; card statement
  rows are `local`. Add a row here when an app adds an AI feature.
- The Theme and sidebar card writes `oriz:sidebar-collapsed` (the layout kit key) so every app starts collapsed.
- Signed-in users sync the store to their own Firestore doc via `@chirag127/sync/firestore`. Sign-in shows
  only when the build has `NEXT_PUBLIC_FIREBASE_*` values.
- Kit 83c9487: oz-ai 3.0.0, ai-settings 0.2.0, layout 0.2.0 (Base UI tooltips, collapsible sidebar). oz-ai is
  not on npm, so `pnpm-workspace.yaml` overrides it to the vendored tarball. Delete `.next` before a build
  after a kit upgrade: a stale cache kept old CSS once.

## Datasets moved to `data/datasets/` (2026-12-11)

- The five open datasets keep their schema (`lib/data/schema.ts`) and are read with `node:fs` at build
  time. Pages, JSON and CSV downloads are static routes under `/data/<slug>/`.
