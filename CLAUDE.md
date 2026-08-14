# CLAUDE.md — waze-checker (rewrite branch)

Full rewrite of a Waze road-graph scanner/analyzer. The legacy PHP/Ember
product lives on `main`; this branch (`rewrite`) contains the new product.

## Hard rules

- **English only** in all documentation, code comments, commit messages, and
  identifiers. Not a single word of Russian in the repo.
- **Never use the banyan-memory-bank plugin here** (explicitly disabled in
  `.claude/settings.json`). Use the local Memory Bank workflow commands below.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)
  **without scopes**: `feat: add scan queue`, `fix: renew session cookie` —
  never `feat(scanner): ...`.
- Schema changes only via TypeORM migrations (`synchronize: false`).
- Be polite to the Waze API: default 150 ms delay + jitter between requests,
  exponential backoff on 429/5xx, pause scanning when the session dies.

## Stack

- `server/` — NestJS 11, TypeORM 0.3, Postgres 16 + PostGIS
- `web/` — React 18 + Vite + TS, Tailwind CSS + shadcn/ui, TanStack Query, MapLibre GL
- `deploy/` — docker-compose per country instance, nginx, certbot
- `docs/waze-api.md` — verified Waze API facts (read before touching WazeClient)

## Commands

- Server: `cd server && npm run start:dev` / `npm run lint` / `npm test` / `npm run build`
- Migrations: `cd server && npm run migration:run`
- Web: `cd web && npm run dev` / `npm run lint` / `npm test` / `npm run build`

## Workflow — Memory Bank commands

State lives in `memory-bank/` (tasks.md, activeContext.md, progress.md,
projectbrief.md, techContext.md, systemPatterns.md, productContext.md,
backlog.md, creative/, reflection/, archive/). Commands live in
`.claude/commands/` and pin their own model in frontmatter.

| Command | Model | Purpose |
|---|---|---|
| `/van` | sonnet | Entry point: init/refresh context, assess complexity, route |
| `/plan` | opus | Detailed implementation plan for L2–L4 tasks |
| `/creative` | opus | Design decisions for components flagged in planning |
| `/build` | sonnet | Implement according to the plan |
| `/reflect` | haiku | Post-build review and lessons |
| `/archive` | haiku | Archive completed task docs |
| `/autopilot` | sonnet | Orchestrate the full chain for a task |
| `/focus` | sonnet | Load minimal context for a narrow task |
| `/promote` | sonnet | Promote backlog items into tasks |

Complexity routes: L1 fix → `/van` → `/build`; L2 → `/van` → `/plan` →
`/build`; L3–L4 → `/van` → `/plan` → `/creative` → `/build` → `/reflect` →
`/archive`.

## Reference material

- Tile-engine patterns: `ixxvivxxi/waze-nca-scanner` repo (quad-split queue,
  self-pacing scheduler, dependency-free polygon math).
- Deploy/auth patterns: the `waze-issues` repo (compose + nginx + X-Api-Key).
- Legacy checks SQL: `git show main:backend-php/application/models/api/Segment.php`.
