# oriz-root agent instructions

Repo `chirag127/oriz-root` (GitHub retired the name `oriz`). Two jobs:

1. The home site of `oriz.in` at the repo root: the umbrella directory, shared settings, help and
   legal pages. Next.js 16 static export (`out/`), served by one assets-only Cloudflare Worker named
   `oriz-in` at the root of the domain (no `basePath`).
2. The top umbrella. Three umbrella repos are Git submodules here:
   - `apps/` = `chirag127/oriz-apps` (10 tool apps at `apps/apps/oriz-<name>/`)
   - `guides/` = `chirag127/oriz-guides` (16 blog hubs at `guides/hubs/oriz-blog-<slug>/`, plus all shared blog code)
   - `kit/` = `chirag127/oriz-kit` (shared `@chirag127/*` packages, tarballs in `kit/.tarballs/`)

Workspace path: `C:/ws/repos/own/public/oriz-in` (the folder keeps its old name for now).

## Commands

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | `Done in ...` |
| Typecheck | `pnpm typecheck` | no output, exit 0 |
| Lint | `pnpm lint` | `Checked N files ... No fixes applied.` |
| Unit tests | `pnpm test` | `Test Files  4 passed (4)` |
| Build | `pnpm build` (needs `guides/` installed, or `ORIZ_GUIDES_DIR`) | `check-files OK: N/19000 files, 0 oversized, 0 .map files.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, N pages)` |
| Preview | `pnpm preview` | serves `out/` on `http://127.0.0.1:4322/` |
| Deploy | CI only (`deploy.yml` after `ci` passes on main) | workers.dev URL |

## Layout

- `app/`: pages (home, `/tools/`, `/data/`, `/settings/`, `/settings/ai/`, `/help/`,
  `/about/`, `/privacy/`, `/terms/`, `/legal/`, `/support/`, `/contact/`, 404) and metadata routes
  (`sitemap.xml` index, `sitemap-root.xml`, `robots.txt`, `llms.txt`).
- `/blog/` and `/blog/rss.xml` are not built here. They live in `chirag127/oriz-guides` (`site/`), and
  `scripts/blog.ts` builds that site and copies it into `out/blog/` during `pnpm build`. Locally it uses
  the `guides/` submodule. CI checks out oriz-guides (no submodules) into `.oriz-guides`. No extra Worker or route.
- `lib/site.ts`: the single list of the 10 apps and 16 hubs. Edit it when an app or hub path changes.
- `lib/posts.ts`: home page guide counts and featured posts, read at build time from
  `guides/data/blog-feed.json` (refresh it in oriz-guides with `pnpm feed`).
- `data/datasets/<slug>/dataset.json`: open datasets with official source and check date.
- `components/shell/`: kit shell wrapper. `SmartLink` uses `next/link` only for routes this Worker
  owns; links to other apps and hubs are plain `<a>` (they are different builds).
- `vendor/*.tgz`: `@chirag127/*` kit packages copied from `kit/.tarballs/`, used as `file:` deps.

## Submodule rules

- `apps/`, `guides/` and `kit/` are separate builds. This site's build, TypeScript, Biome, Vitest and
  Tailwind (`@source not`) exclude them. CI checks out with `submodules: false`. Keep it that way.
- Work inside the child repo, push it, then bump its pointer here (`git add apps guides kit`).
- Clone everything with `git clone --recurse-submodules https://github.com/chirag127/oriz-root.git`.

## Rules

- shadcn/ui default look (Base UI), light and dark, system font. Header and sidebar from
  `@chirag127/layout`; nothing sticky. Header gear links to `/settings/`.
- Static only: no Worker script, `run_worker_first` off, `not_found_handling: 404-page`.
  Do not add `oriz.in` routes here; the Finalize stage attaches them.
- Nothing may use up a free-tier limit: no new Worker, route or cron job.
- AI is client side only (`@chirag127/oz-ai` + `@chirag127/ai-settings`). No site-owned AI keys.
- Facts cite an official source; unknown values are `null`.
- Third-party scripts load only from a `NEXT_PUBLIC_*` value; empty means not loaded.
  GA4, Clarity and PostHog only after consent. Ads off unless `NEXT_PUBLIC_ADS_ENABLED=true`.
- Push alerts are opt-in only: never ask for notification permission on page load (okf/push-alerts.md).
- Internal links end with `/`. Secrets go in GitHub secrets or untracked `.env.local`.
