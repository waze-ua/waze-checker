# Active Context

## Current focus

MVP complete and running locally. Full Belarus scan in progress
(11 694 tiles, self-paced ~7 s/tile, session of the admin editor).

## How to run locally

- DB: `docker compose up -d db` (postgis on 127.0.0.1:5434)
- API: `cd server && npm run build && PORT=3000 SCAN_FULL_PASS_DAYS=1 node dist/main.js`
  (env from `server/.env`, ADMIN_API_KEY=change-me locally)
- Web: `cd web && npm run dev` → http://localhost:5173 (proxy /api → :3000)
- Paste `_web_session` in Settings; scanner pauses automatically when it dies.

## Next candidates

- Tech debt: wrap per-tile ingest in a DB transaction; scan_runs stats.
- Phase 2 (see backlog): changes feed + approve, user zones without cookie,
  managed-areas zones, admin-password auth model (PH2-008), more checks.
- Deploy to waze-scanner.ster.by (ster@95.128.71.94, shared postgres) —
  postponed; follow other projects' layout on that host.

## Key constraints

- English-only repo artifacts; scopeless Conventional Commits.
- banyan-memory-bank plugin is forbidden here.
- Waze politeness: 150 ms + jitter, backoff, one account per instance.
