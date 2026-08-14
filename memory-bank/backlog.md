# Backlog

## Phase 2

- PH2-001 Changes feed: `/changes` API + UI, approve flow, highlight
  Primary/Highway (`roadType` 2/3/6/7) changes from `segment_changes`.
- PH2-002 User responsibility zones: `user_zones` polygons drawn on the map,
  problems filtered via `ST_Within(problems.geom_point, zone)`. Refined
  (user, 2026-08-14): a zone must work WITHOUT a Waze cookie — a user just
  draws/saves an area (e.g. half an oblast) and sees problems only from it,
  or switches back to the whole country.
- PH2-003 Managed-areas filter: import editor's `managedAreas` (Features
  `managedAreas=true` / WME SDK) and filter problems by them. Refined: a
  user MAY paste their own cookie; then their Waze managed areas become
  available as ready-made zones.
- PH2-009 Street identity fragmentation check (user, 2026-08-14): a through
  road keeps one name but its street ID changes along the way — e.g. outside
  a settlement the road name has street ID X; inside the settlement the
  street is "улица Советская" with the road name as an alternate; past a
  long settlement the same road name continues under street ID Y. Flag
  groups of segments where the SAME street name (within the same city, and
  also with no city at all) maps to DIFFERENT street IDs — highlight each
  such name→multiple-IDs split so the editor can merge/fix naming.
- PH2-008 Auth model: the admin logs into the admin area with a password and
  sets the MAIN Waze session — the whole-country scan always runs under this
  session only. Regular users get their own accounts; their cookies are never
  used for country scanning, only for user-scoped features (managed areas).
- PH2-004 Port remaining legacy checks: withoutSpeed, withLowLock,
  withoutTurns, notConnected, short, withNameWithoutCity, unpaved,
  withAverageSpeedCamera, new, revDirection, toll
  (SQL reference: `git show main:backend-php/application/models/api/Segment.php`).
- PH2-005 Companion userscript: one-click session handover from WME to the app.
- PH2-006 Real app users/roles instead of the single `ADMIN_API_KEY`.
- PH2-007 Venue (POI/landmark) scanning — Features already returns `venues`
  with `venueLevel/venueFilter`; store and analyze later.

- PH2-011 Official Belarus camera cross-check (user idea, 2026-08-14):
  compare Waze cameras and average-speed zones against the official source
  speed-control.by/equipment-ru.html. Feasibility verified live: the page
  embeds three Yandex Map Constructor maps whose full data sits in the
  widget HTML (`https://yandex.ru/map-widget/v1/?um=constructor:<id>`,
  JSON config `userMap.features`): stationary sensors (points, id
  1a6a98c1…), average-speed systems (72 LineString control zones, id
  b9dca9f1…), monitoring equipment (id ca79079e…). Checks to build:
  (a) official stationary camera with no Waze camera nearby (and vice
  versa — fetch Features with `cameras=true`); (b) official average-speed
  zone whose overlapping Waze segments lack the average-speed camera flag
  (fwd/rev flags), and Waze-flagged segments outside any official zone.
- PH2-010 "Rescan this tile now" action next to a problem — marks the
  covering scan tile pending and ticks it, so a fix made in WME resolves the
  problem immediately instead of waiting for the next full pass.

## Tech debt

- TD-001 Per-tile ingest is not transactional: a crash between segment
  upserts and change-log writes loses 'added'/'changed' rows (observed once
  during the GeoJSON-typing bug).
