---
type: Reference
description: Commands for the oriz.in root site with healthy output.
tags: [commands, ci]
generated:
  by: claude
  at: 2026-12-11
---

# Commands

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | `Done in ...` |
| Typecheck | `pnpm typecheck` | no output, exit 0 |
| Lint | `pnpm lint` | `Checked N files ... No fixes applied.` |
| Unit tests | `pnpm test` | `Test Files  4 passed (4)` |
| Build | `pnpm build` | `blog: copied oriz-guides site/out into out/blog/ ...` then `check-files OK: N/19000 files, 0 oversized, 0 .map files.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, N pages)` |
| Preview | `pnpm preview` | `Serving ... at http://127.0.0.1:4322/` |
| Deploy | CI `deploy.yml` (or `pnpm deploy` with Cloudflare env) | workers.dev URL |

- `pnpm build` needs the oriz-guides checkout with its dependencies: the `guides/` submodule by default, or set
  `ORIZ_GUIDES_DIR`. Run `git submodule update --init guides` and `pnpm install --frozen-lockfile --dir guides` once.
- Guide counts and the `/blog/` feed come from `oriz-guides/data/blog-feed.json`. Refresh it in oriz-guides
  with `pnpm feed` when hubs publish posts, commit it there, then rebuild this site.
- CI order: checkout of this repo (no submodules) and of `chirag127/oriz-guides` (into `.oriz-guides`), install both,
  typecheck, lint, test, build, budget; deploy runs after `ci` succeeds on `main`.
