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

## Tech debt

(none yet)
