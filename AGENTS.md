# oriz-in agent instructions

Oriz root site (`oriz.in`): the umbrella directory, shared settings, help and legal pages.
Next.js 16 static export (`out/`), served by one assets-only Cloudflare Worker named `oriz-in`
at the root of the domain (no `basePath`). The 10 tool apps and 16 blog hubs are separate repos
and separate Workers on path routes under `oriz.in`.

## Commands

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | `Done in ...` |
| Typecheck | `pnpm typecheck` | no output, exit 0 |
| Lint | `pnpm lint` | `Checked N files ... No fixes applied.` |
| Unit tests | `pnpm test` | `Test Files  3 passed (3)` |
| Build | `pnpm build` (needs `../oriz-guides` installed, or `ORIZ_GUIDES_DIR`) | `check-files OK: N/19000 files, 0 oversized, 0 .map files.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, N pages)` |
| Preview | `pnpm preview` | serves `out/` on `http://127.0.0.1:4322/` |
| Deploy | CI only (`deploy.yml` after `ci` passes on main) | workers.dev URL |

## Layout

- `app/`: pages (home, `/tools/`, `/data/`, `/settings/`, `/settings/ai/`, `/help/`,
  `/about/`, `/privacy/`, `/terms/`, `/legal/`, `/support/`, `/contact/`, 404) and metadata routes
  (`sitemap.xml` index, `sitemap-root.xml`, `robots.txt`, `llms.txt`).
- `/blog/` and `/blog/rss.xml` are not built here. They live in `chirag127/oriz-guides` (`site/`), and
  `scripts/blog.ts` builds that site and copies it into `out/blog/` during `pnpm build`. CI checks out
  oriz-guides (no submodules) into `.oriz-guides`. No extra Worker or route.
- `lib/site.ts`: the single list of the 10 apps and 16 hubs. Edit it when an app or hub path changes.
- `lib/posts.ts`: home page guide counts and featured posts, read at build time from
  `oriz-guides/data/blog-feed.json` (refresh it there with `pnpm feed`).
- `data/datasets/<slug>/dataset.json`: open datasets with official source and check date.
- `components/shell/`: kit shell wrapper. `SmartLink` uses `next/link` only for routes this Worker
  owns; links to other apps and hubs are plain `<a>` (they are different builds).
- `vendor/*.tgz`: `@chirag127/*` kit packages from `oriz-kit/.tarballs`, used as `file:` deps.

## Rules

- shadcn/ui default look (Base UI), light and dark, system font. Header and sidebar from
  `@chirag127/layout`; nothing sticky. Header gear links to `/settings/`.
- Static only: no Worker script, `run_worker_first` off, `not_found_handling: 404-page`.
  Do not add `oriz.in` routes here; the Finalize stage attaches them.
- AI is client side only (`@chirag127/oz-ai` + `@chirag127/ai-settings`). No site-owned AI keys.
- Facts cite an official source; unknown values are `null`.
- Third-party scripts load only from a `NEXT_PUBLIC_*` value; empty means not loaded.
  GA4, Clarity and PostHog only after consent. Ads off unless `NEXT_PUBLIC_ADS_ENABLED=true`.
- Push alerts are opt-in only: never ask for notification permission on page load (okf/push-alerts.md).
- Internal links end with `/`. Secrets go in GitHub secrets or untracked `.env.local`.
