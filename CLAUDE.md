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

## Workflow — Memory Bank

The standalone `ixxvivxxi/memory-bank` bundle (v0.3.1) is installed: procedures in
`.agents/skills/mb-*`, runner in `.agents/memory-bank/scripts/mb-run.py`, project
adapter in `memory-bank/workflow.md`. State lives in `memory-bank/` (tasks.md,
activeContext.md, progress.md, backlog.md, workflow.md, archive/); the runner is
the only writer of `memory-bank/.run/`.

| Command | Purpose |
|---|---|
| `mb-go <ID or description>` | Start one task and route it through VAN→…→ARCHIVE |
| `mb-status` | Read-only: active run, stage, checks, next action |
| `mb-gate <decision> [comment]` | Record an explicit decision on the open gate |
| `mb-resume` | Continue the run from disk |
| `mb-focus` / `mb-remaining` | Read-only: focus and full inventory |
| `mb-autopilot <scope>` | Unattended batch over an explicit scope |

Backlog IDs: `TD-NNN` (tech debt) and `FI-NNN` (feature ideas). The checks
roadmap (`CH-NN`) and Phase 2 queue (`PH2-NNN`) stay in `memory-bank/backlog.md`.
Upgrade check: `python3 .agents/memory-bank/scripts/check-updates.py .`.

## Reference material

- Tile-engine patterns: `ixxvivxxi/waze-nca-scanner` repo (quad-split queue,
  self-pacing scheduler, dependency-free polygon math).
- Deploy/auth patterns: the `waze-issues` repo (compose + nginx + X-Api-Key).
- Legacy checks SQL: `git show main:backend-php/application/models/api/Segment.php`.
