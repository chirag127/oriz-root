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
- `/settings/` pages are `noindex`. `robots.txt` does not block them, so crawlers can see the `noindex` tag.

## Shared settings (2026-12-11, redesign r35)

- `/settings/` holds the everyday settings: Account and sync, an AI link card, Appearance (Light, Dark or
  System, sidebar switch, browser zoom note), Privacy and ads, and Your data (settings file and Reset all).
  `/settings/ai/` is the real AI page with the `AiSettingsPanel` from `@chirag127/ai-settings` 0.3.0 (four
  provider groups, one-line rows, closed details). The panel is in the static HTML with the default settings.
- Old links still work: an inline script on `/settings/` forwards `#ai` and `?code=` to `/settings/ai/` and
  keeps the query. The OpenRouter callback is `/settings/ai/`.
- The consent bar (`ConsentBar` from `@chirag127/consent` 0.3.0) sits in the page flow at the top of the main
  content. `consentInitScript` in `<head>` decides before paint whether it shows. It renders only when GA4,
  Clarity or PostHog is configured.
- `lib/ai-features.ts` copies every app's own AI feature list (app, app name, id, label, floor) into
  `APP_AI_FEATURES`, grouped by app in `APPS` order. The ids are exactly the ids each app passes to
  `privacyFor`, so a choice made here applies in the app. `AI_FEATURES` passes the plain label plus `app`, and
  the kit panel groups the rows by app with a summary line each. `tests/unit/ai-features.test.ts` checks that every app is covered
  and, when the sibling app repos are present, that ids and floors match each app's source file. Update a
  row here when an app adds or changes an AI feature.
- The Appearance card writes `oriz:sidebar-collapsed` (the layout kit key) so every app starts collapsed.
- Signed-in users sync the store to their own Firestore doc via `@chirag127/sync/firestore`. Sign-in shows
  only when the build has `NEXT_PUBLIC_FIREBASE_*` values. Local builds read them from untracked `.env.local`;
  CI reads the GitHub secrets of the same names in the `pnpm build` step of `ci.yml` (deploy only uploads `out/`).
- Sync is plain, with no opt-out (owner decision ops-key-sync, 2026-12-11: "sync plain no opt out"). API keys
  sync with the other settings as one document, last write wins by `updatedAt`. The old "Also sync my API
  keys" box is gone; `lib/settings-sync.ts` removes its stale `oriz:sync-ai-keys` flag once and gives the
  plain-words sync status line. `tests/unit/settings-sync.test.ts` checks that keys sync both ways between two
  browsers. The settings file export still leaves keys out unless "Include API keys in the file" is on.
- The email link option is hidden until both `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and
  `NEXT_PUBLIC_AUTH_EMAIL_ENDPOINT` are set (no oriz-auth email Worker is deployed yet). Google sign-in is live.
- Kit 4c246dd: ai-settings 0.2.1 (List button name starts with its visible text; no hydration mismatch) and
  layout 0.2.1 (header search label on one line). This repo had no local CSS workaround for either.
- Kit 83c9487: oz-ai 3.0.0, ai-settings 0.2.0, layout 0.2.0 (Base UI tooltips, collapsible sidebar). oz-ai is
  not on npm, so `pnpm-workspace.yaml` overrides it to the vendored tarball. Delete `.next` before a build
  after a kit upgrade: a stale cache kept old CSS once.

## Combined blog feed at /blog/rss.xml (2026-12-11)

- Worker routes on the zone are only `oriz.in/blog/<hub>` and `oriz.in/blog/<hub>/*`, so `/blog/rss.xml` and
  `/blog/` fall through to the `oriz.in` Custom Domain, which is this Worker. `blog.oriz.in/rss.xml` 301s here.
- Moved to `chirag127/oriz-guides` (2026-12-11, owner decision: everything blog-related lives in the blog
  umbrella). oriz-guides `site/` builds `/blog/` and `/blog/rss.xml` with `basePath: '/blog'`;
  `scripts/blog.ts` here copies its `site/out/` into `out/blog/`. This Worker still serves both URLs, so no
  Worker or route was added. The post snapshot is `oriz-guides/data/blog-feed.json` (`pnpm feed` there).
- The old `/blog/` count (525) was a hand-kept number; counts now come from the snapshot of posts in the live
  hub sitemaps (843 on 2026-12-11).

## Datasets moved to `data/datasets/` (2026-12-11)

- The five open datasets keep their schema (`lib/data/schema.ts`) and are read with `node:fs` at build
  time. Pages, JSON and CSV downloads are static routes under `/data/<slug>/`.

## Top umbrella oriz-root (2026-12-11)

- Owner asked for one repo that is the home site and the umbrella of all umbrellas. The repo
  `chirag127/oriz-site-in` was renamed to `chirag127/oriz-root`; `oriz` is retired on GitHub (HTTP 422).
- Submodules: `apps/` = oriz-apps, `guides/` = oriz-guides, `kit/` = oriz-kit. The home site build does not
  read them, except `guides/` as the default `ORIZ_GUIDES_DIR`. TypeScript, Biome, Vitest and Tailwind
  (`@source not`) exclude them, and CI checks out with `submodules: false`. No Worker, route or cron added.
