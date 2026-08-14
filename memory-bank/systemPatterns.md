# System Patterns — waze-checker (rewrite)

## Architecture

NestJS modules (`server/src/`):

- `config/` — env parsing + country config loader (`config/countries/<code>.json` + GeoJSON polygon)
- `waze/` — `WazeClient`: Features fetches; concurrency 1, `REQUEST_DELAY_MS` (150) ± 30% jitter, exponential backoff 30 s → 30 min on 429/5xx, 45 s timeout; error code 100 → `SessionExpiredError`
- `waze-session/` — stores pasted `_web_session`; validates via `/login/get`; cron re-validation (~6 h) persisting rolled `set-cookie`; status machine `active/expired/invalid/missing`; scanner gates on `active`
- `scanner/` — tile queue engine ported from waze-nca-scanner: DB-backed `scan_tiles`, seed grid 0.05° over country polygon, quad-split when a fetch returns ≥ `SCANNER_SATURATED_AT` segments (maxDepth 6), empty-tile auto-disable, self-pacing full-pass scheduler (`delayMsForFullPassSpread`), tick coalescing
- `ingest/` — upsert order cities → streets → nodes → segments → connections; `attrs_hash` over normalized attrs; unchanged → touch `last_seen_at`; changed/new → row in `segment_changes`; removal only for segments fully inside the scanned bbox
- `checks/` — registry of `CheckDefinition {code, run(bbox, rules)}`, runs after each tile (bbox + 0.01° buffer); MVP: `speed-in-settlement`, `unconnected-crossing`
- `problems/` — dedupe by unique `dedupe_key` (`check:sortedIds`); statuses `open/resolved/approved`; resolved auto-sweeps when the condition disappears; approved survives re-detection
- `api/` — REST controllers for the SPA, guarded by `X-Api-Key` (`ADMIN_API_KEY`)

## Data model core

Current state + append-only change log (no full snapshots):
`segments` (geom GiST, attrs, `raw jsonb`, `attrs_hash`, `first/last_seen_at`, `deleted_at`),
`nodes`, `streets`, `cities`, `connections` (from_segment, dir, to_segment PK),
`segment_changes` (change_type, changed_fields jsonb, geom_point, status),
`scan_tiles`, `scan_runs`, `problems`, `waze_sessions`, `app_settings`.

## Reused patterns (source projects)

- waze-nca-scanner `server/src/scanner/`: `tile-grid.ts` (sha256 tile keys, idempotent reseed), `belarus-polygon-contains.ts` (ray casting + Liang–Barsky, zero deps), `scanner.service.ts` (queue/split/pacing)
- waze-issues `deploy/` + `api-key.guard.ts`
- Legacy check SQL: `git show main:backend-php/application/models/api/Segment.php`

## Rules

- All docs/comments/commits in English only.
- New country = new JSON + GeoJSON config, no code changes.
- Never enable the banyan-memory-bank plugin in this repo (explicitly disabled in `.claude/settings.json`); the project uses the local `.claude/commands/` Memory Bank workflow instead.
