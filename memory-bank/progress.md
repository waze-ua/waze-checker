# Progress

## 2026-08-14 — MVP built end-to-end (M0–M7)

- M0: branch `rewrite`, legacy removed, Memory Bank + `docs/waze-api.md`.
- M1: NestJS skeleton (`/api/health`), Vite+React+Tailwind+shadcn shell,
  docker-compose (postgis+api+web) verified.
- M2: full schema migration (segments/nodes/streets/cities/connections/
  segment_changes/problems/scan_tiles/scan_runs/waze_sessions/app_settings),
  GiST indexes verified on postgis:16.
- M3: WazeClient (delay+jitter, backoff, code-100 detection) + WazeSession
  (validate via /login/get, 4h keep-alive cron, rolled-cookie persistence).
  Live: real session validated (username/rank), Minsk bbox fetch 2125
  segments; found the Accept-header 406 quirk; verified `connections` map
  shape (from_dir/to_dir/navigable).
- M4: scanner engine (seed grid from OSM outline, quad-split, retry,
  self-pacing) + ingest (attrs_hash change detection, segment_changes log,
  soft-delete removals). Live: clean scan adds counted, rescan is a no-op,
  saturation split verified.
- M5: checks speed-in-settlement + unconnected-crossing with PostGIS
  integration tests; 3 real crossing problems found in central Minsk and
  spot-checked in WME.
- M6: REST API + SPA (Settings with session modal + scanner controls,
  Problems with map/summary/approve, Segments with viewport geometry),
  browser-verified end to end.
- M7 (local): full Belarus reseed — 11 694 tiles; scanner running locally
  self-paced for a 1-day full pass. Production deploy postponed by user
  (target later: waze-scanner.ster.by).

Known tech debt: ingest is not transactional per tile (a mid-ingest crash
can insert segments without their change rows); no scan_runs accounting yet.
