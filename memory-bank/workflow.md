# Memory Bank — Project adapter

This file supplies the project-specific paths, commands, policies and evidence requirements for the
Memory Bank workflow. The reusable procedures live in `.agents/skills/mb-*/SKILL.md` and run through
`.agents/memory-bank/scripts/mb-run.py`. When this adapter and a procedure disagree, this adapter and
`CLAUDE.md` win. Keep existing task, backlog and history; the installer does not manage `memory-bank/`.

## Invocation and transitions

- `mb-go <ID or description>` starts a routed run; `mb-status` inspects it; `mb-gate <decision> [comment]`
  records an explicit decision; `mb-resume` continues from disk. In DSH ask for the skill by name; in Pi
  use `/mb-go`; in Codex use `$mb-go`. Do not introduce unprefixed aliases such as `/plan`.
- The runner is the only writer of `memory-bank/.run/`. Never edit run JSON and never mix runners.
- `mb-archive` is explicit only: it moves a finished task into `memory-bank/archive/` and commits it
  locally. Push is never implied by archive; it requires an explicit request.
- Chat replies, gates and summaries follow the user's language (Russian); artifacts are English.

## Language and conventions

- **English only** in every repo artifact: code, comments, commit messages, docs, and new Memory Bank
  records. No Russian words in the repo. (Existing historical backlog notes are Russian — they are
  evidence and are preserved verbatim, not translated or rewritten.)
- Format artefacts as `memory-bank/archive/archive-<TASK-ID>.md` on archive.
- The Memory Bank system here is `ixxvivxxi/memory-bank` (`mb-*`). Never use the Banyan Memory Bank
  plugin (`banyan-memory-bank` is explicitly disabled in `.claude/settings.json`); never confuse it
  with `bmb-*`.

## Memory files

| File | Role | Budget |
| --- | --- | --- |
| `memory-bank/tasks.md` | Active task: goal, checklist, current status, next step, decisions and evidence links | Up to 150 short lines / 15 KiB |
| `memory-bank/activeContext.md` | Current constraints, blockers, decisions and links; not a run log | Up to 60 short lines / 8 KiB |
| `memory-bank/backlog.md` | Open/Closed `TD-*` and `FI-*` items; IDs unique across the backlog | — |
| `memory-bank/progress.md` | Append-only history of completed milestones | — |
| `memory-bank/projectbrief.md`, `productContext.md`, `techContext.md`, `systemPatterns.md` | Standing project context; read when the task touches them | — |

`creative/`, `reflection/` and `archive/` hold decisions, retrospectives and completed records.

## Environment

- Host `minipc` (systemd user service for DSH). Do not restart services without an explicit request.
- DB: `docker compose up -d db` — PostGIS on `127.0.0.1:5434`, database `waze_checker_by`, user/pass
  `waze`/`waze` (see `docker-compose.yml`). Check `ss -ltn` before starting anything: ports are shared.
- API: `cd server && npm run build && PORT=3000 SCAN_FULL_PASS_DAYS=1 node dist/main.js`
  (env from `server/.env`; locally `ADMIN_API_KEY` is a dev key). OpenAPI/health: `GET /api/health`.
- Web: `cd web && npm run dev` → http://localhost:5173, proxies `/api` → `:3000`.
- Full stack in containers: `docker compose up` (web on `127.0.0.1:8080`).
- Read the Waze API facts in `docs/waze-api.md` before touching `WazeClient` or ingest.

## Checks

| Area | Command | When required |
| --- | --- | --- |
| Server lint/build | `cd server && npm run lint && npm run build` | Backend/TS changes |
| Server tests | `cd server && npm test` | Backend logic changes |
| Web lint/build | `cd web && npm run lint && npm run build` | Frontend changes |
| DB migrations | `cd server && npm run migration:run` | When adding a migration |
| Country scan data | not a check — live data; run only on explicit request | — |

- `npm test` runs `jest --passWithNoTests`. Integration specs (`server/src/checks/checks.integration.spec.ts`)
  need a real PostGIS via `DATABASE_URL` (from `server/.env`) and fixtures in a far-away bbox — start the
  `db` container first; they skip cleanly when `DATABASE_URL` is unset.
- No E2E/browser suite exists yet; browser verification is manual. Never report manual/browser checks as
  automated passes.
- Confirm isolation before running anything against data: DB here is local dev only, never shared prod.

## Layout

| Area | Path |
| --- | --- |
| API modules | `server/src/<module>/` (scanner, ingest, checks, problems, segments, cameras, settings, waze, waze-session) |
| Checks | `server/src/checks/checks/*.check.ts`, registered in `checks.module.ts`, enabled in `server/config/countries/belarus.json` (`rules.checksEnabled`) |
| Entities/migrations | `server/src/<module>/entities/`, `server/src/migrations/` (TypeORM, `synchronize: false`) |
| Country config | `server/config/countries/*.json` + GeoJSON polygon |
| SPA | `web/src/` (admin SPA: Problems, Segments, Settings; MapLibre GL) |

## Policies

### Database schema

- Schema changes only via TypeORM migrations. `synchronize: false`; never edit the schema by hand.
- Migration commands: see Checks table.

### Commits and release history

- Conventional Commits **without scopes**: `feat: add scan queue`, never `feat(scanner): ...`.
- Commit locally unless the user explicitly asks to push. Never push to main/master by default; this
  project works on the `rewrite` branch.
- Changelog: none — history is `memory-bank/progress.md` plus git log.

### Phases and deployment

- M0–M7 (MVP) are done. The country grid is 0.08° tiles (~4 760 tiles incl. splits), never enumerate
  with larger bboxes — Waze silently drops minor roads.
- Production runs on the VPS as `waze-checker.ster.by` (compose in `deploy/`, images built by
  `.github/workflows/deploy.yml`, auto-deploy on push to `rewrite` touching `server/`, `web/` or
  `deploy/`). GHCR packages are private: the VPS deploy job pulls only after `docker login ghcr.io`,
  otherwise `deploy.sh` builds locally. Runtime secrets live only in the VPS `deploy/.env.prod`.
- Host nginx vhost + certificate are installed once with `sudo ~/waze-checker/deploy/install-nginx.sh`.

## Waze politeness contract

- 150 ms + jitter between upstream requests; exponential backoff on 429/5xx; pause scanning when the
  session dies. One account per instance. Never bypass these in tests or scripts.

## Living documentation

| Document | Owns | Update when |
| --- | --- | --- |
| `docs/waze-api.md` | Verified Waze API facts | Before/after changing WazeClient or ingest |
| `memory-bank/progress.md` | Milestone history | After a completed run/archive |
| `memory-bank/backlog.md` | Open/closed TD/FI items | After archive |
| `CLAUDE.md` / `README.md` | Project conventions/entry docs | When conventions/commands change |

## Queues

- Backlog IDs: `TD-NNN` (tech debt), `FI-NNN` (feature ideas).
- Checks roadmap IDs (`CH-NN`) live in `memory-bank/backlog.md` under their thematic section;
  phase-2 items are `PH2-NNN` and remain in the same file.
- External sources of open work: none.

## Completion and revalidation

- Finish checks before review; record command, date, environment, code state and result.
- After a change, identify what was affected and why a check needs repeating. A new failure on a required
  gate blocks progress.
- For REFLECT or documentation changes, reuse a prior pass only when code, configuration, dependencies
  and environment are proven unchanged; label it reused evidence.

## Tools

Load the named skill through the host's mechanism or read its `SKILL.md`. Ask questions with the host's
prompt tool or in chat. Preserve unrelated work; do not copy settings, hooks or permissions from other
hosts.
