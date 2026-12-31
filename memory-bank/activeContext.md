# Active Context

## Current focus

No active Memory Bank run. Task management was migrated to the installed
`ixxvivxxi/memory-bank` bundle (v0.3.1): procedures in `.agents/skills/mb-*`,
runner in `.agents/memory-bank/scripts/mb-run.py`, adapter in
`memory-bank/workflow.md`. Start a task with `mb-go <ID>` or inspect with
`mb-status` / `mb-focus`.

## Last state (2026-08-17)

- Camera cross-check (PH2-011) is done: 106 official speed cameras missing in
  Waze, 313 Waze cameras with no registry point, 8 unmapped average-speed
  zones, 65 stale avg-speed flags.
- Session lifecycle is solved without stored credentials: persistent browser
  profile (`npm run waze:login`) + hourly headless cookie harvest; validation
  probes Features.
- Nothing is running locally right now (no DB container, no API on :3000).

## How to run locally

- DB: `docker compose up -d db` (PostGIS on `127.0.0.1:5434`)
- API: `cd server && npm run build && PORT=3000 SCAN_FULL_PASS_DAYS=1 node dist/main.js`
  (env from `server/.env`; dev `ADMIN_API_KEY`)
- Web: `cd web && npm run dev` → http://localhost:5173 (proxy /api → :3000)
- Country-wide checks must use 0.08° tiles; bigger bboxes drop minor roads.

## Next candidates

- FI-008 EV charging cross-check (belcharge.by) — blocked on venue ingestion (FI-004).
- TD-001 transactional per-tile ingest; FI-001 "Rescan this tile now".
- Phase 2: changes feed (FI-005), user zones (FI-006), managed areas (FI-007),
  auth model (FI-002), companion userscript (FI-003), more checks (CH-11/12/13).

## Key constraints

- English-only repo artifacts; scopeless Conventional Commits.
- `banyan-memory-bank` plugin is forbidden here (disabled in `.claude/settings.json`).
- Waze politeness: 150 ms + jitter, backoff, one account per instance.
