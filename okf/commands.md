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
| Unit tests | `pnpm test` | `Test Files  3 passed (3)` |
| Feed snapshot | `pnpm feed:refresh` | `build-blog-feed: wrote N posts from 16 hubs to data/blog-feed.json` |
| Build | `pnpm build` | `check-files OK: N/19000 files, 0 oversized, 0 .map files.` |
| JS budget | `pnpm check:budget` | `Budget OK (limit 220 KB gzip per page, N pages)` |
| Preview | `pnpm preview` | `Serving ... at http://127.0.0.1:4322/` |
| Deploy | CI `deploy.yml` (or `pnpm deploy` with Cloudflare env) | workers.dev URL |

- Refresh `lib/posts.ts` when hubs gain posts: re-run the frontmatter scan over `../oriz-blog-*/content`.
- CI order: install, typecheck, lint, test, build, budget; deploy runs after `ci` succeeds on `main`.
