# Progress

## 2026-12-31 — production deploy to waze-checker.ster.by

- `deploy/` (compose: API + web on the shared `postgres_app-network`,
  `waze-checker-web` on `127.0.0.1:8098`, `waze-checker-api` with the
  persistent Chromium profile volume) and `.github/workflows/deploy.yml`
  (build/push GHCR images on `rewrite` pushes, then SSH-deploy).
- GitHub Actions secrets `DEPLOY_HOST`/`DEPLOY_USER`/`DEPLOY_SSH_KEY` set on
  `waze-ua/waze-checker`; runtime secrets live only in the VPS
  `deploy/.env.prod` (`DATABASE_URL`, `ADMIN_API_KEY`).
- Database `waze_checker_by` (role `waze_checker`, PostGIS 3.4) created on
  `main-postgres`; migrations run on API container start; seed grid of 4656
  tiles inserted (0.08°).
- API image now ships headless Chromium (`server/Dockerfile` installs the
  playwright-core shell + shared libs); browser-refresh endpoint works and
  returns `invalid` because the uploaded August browser profile is logged
  out — a fresh `_web_session` is needed in Settings.
- GHCR packages are private; the VPS deploy job cannot pull without
  `docker login ghcr.io`, so `deploy.sh` falls back to a local build on the
  VPS (works, ~5 min per deploy).
- Host nginx vhost + Let's Encrypt still to be installed with sudo
  (`~/waze-checker/deploy/install-nginx.sh`); until then the domain serves
  the default vhost.

## 2026-08-17 — camera cross-check live + credential-less login

- Official registry imported from speed-control.by (465 stationary, 72
  avg-speed zones, 10 monitoring). Waze cameras harvested from
  permanentHazards type 10 (818 SPEED, 150 RED_LIGHT, 4 BUS_LANE, 2 combo);
  the legacy `cameras` collection is empty for Belarus.
- Cross-check results (SPEED-only, ~400 m tolerance): 106 official cameras
  missing in Waze, 313 Waze speed cameras без registry point, 8 unmapped
  avg-speed zones (M-8/R-23/M-7), 65 stale avg-speed flags.
- Session lifecycle solved: /login/get lies at end-of-life — validation now
  probes Features; Playwright persistent-profile login (`npm run
  waze:login`) + hourly headless cookie harvest keeps the session alive
  with no stored credentials.
- UI: explicit banner on missing/invalid API key.

## 2026-08-14 (evening) — full-detail Belarus scan + 12 checks live

- Found and fixed the Features truncation trap: bboxes over ~0.08° silently
  drop minor road types. Final grid: 0.08° (4 760 tiles incl. splits).
- Full country scan at full detail: 648 768 alive segments, 184 408 km of
  roads, first pass ≈ 30 min at politeness pace.
- 12 checks implemented (10 enabled); country-wide problem counts:
  without-speed 54 467, low-lock 40 898, speed-in-settlement 31 243,
  reverse-only 6 353, route-alternate-with-city 5 504, name-without-city
  495, unconnected-crossing 492, street-id-fragmentation 399 (M-1 split
  into 16 IDs etc.), short-segment 142, new-segment 0 (updatedBy=-1 not
  seen in current API).
- Street model learned: Waze always sets a city on streets; "no city" =
  city row with is_empty=true (fragmentation check normalizes this).
- UI: viewport-scoped summary, Location column (city/street/speeds),
  hover highlight on segments, i18n en/ru/uk.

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
