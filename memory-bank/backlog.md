# Backlog

Open and closed tech-debt (`TD-*`) and feature-idea (`FI-*`) records harvested by `/mb-archive`.
Shown by `mb-van` with no argument or by `mb-focus`. The checks roadmap (`CH-NN`) and the Phase 2
queue (`PH2-NNN`) are the remaining thematic queues and live in the sections below — do not duplicate
them as TD/FI items. This file records backlog state only; no task is in progress unless an active
run exists (`.agents/memory-bank/scripts/mb-run.py status . --json`).

## Tech Debt

- **TD-001** — **Per-tile ingest is not transactional.** A crash between segment upserts and change-log
  writes loses `added`/`changed` rows from `segment_changes` (observed once during the GeoJSON-typing
  bug); a tile then looks scanned while its history is incomplete. Wrap the whole per-tile ingest in one
  DB transaction and surface partial failures. Related: `scan_runs` still has no per-run stats.
  _Discovered: MVP build · 2026-08-14 · retry-safe ingest is a prerequisite for any unattended scan_
  _Candidate command: `/mb-van TD-001`_

## Feature Ideas

- **FI-001** — **"Rescan this tile now" action next to a problem.** Mark the covering scan tile pending
  and tick it immediately, so a fix made in WME resolves the problem without waiting for the next full
  pass (currently up to 7 days). Needs a small API call plus a Problems-table button; relies on the
  tile grid being the single source of truth for coverage.
  _Discovered: Phase 2 backlog (PH2-010) · 2026-08-17_
  _Candidate command: `/mb-van FI-001`_

- **FI-002** — **Real app users and roles instead of the single `ADMIN_API_KEY`.** Today one shared key
  protects the whole SPA and API; there are no per-user accounts, no login screen, and no separation
  between an admin who sets the main Waze session and regular users. Supersedes the auth half of
  PH2-008. Design decision needed: password accounts vs magic links, and where sessions live.
  _Discovered: Phase 2 backlog (PH2-006/PH2-008) · 2026-08-17_
  _Candidate command: `/mb-van FI-002`_

- **FI-003** — **Companion userscript for one-click session handover from WME.** Pasting `_web_session`
  by hand is fragile and exposes the cookie; a small userscript on waze.com could post the cookie
  straight into Settings for the current editor. Needs an agreed endpoint/token and a security review
  because the cookie is an account credential.
  _Discovered: Phase 2 backlog (PH2-005) · 2026-08-17_
  _Candidate command: `/mb-van FI-003`_

- **FI-004** — **Venue (POI/landmark) scanning and storage.** Features already returns `venues` with
  `venueLevel`/`venueFilter`; ingest currently ignores them. Storing venues unlocks category checks
  (charging stations, parking, fuel) and the EV cross-check idea (PH2-012) that is blocked on it.
  Decide the table shape and whether to store every venue or only selected categories.
  _Discovered: Phase 2 backlog (PH2-007) · 2026-08-17_
  _Candidate command: `/mb-van FI-004`_

- **FI-005** — **Changes feed: `/changes` API + UI and approve flow.** `segment_changes` already logs
  added/changed/removed rows, but nothing surfaces them; build a feed page, highlight
  Primary/Highway (`roadType` 2/3/6/7) changes, and let the editor approve a change so it leaves the
  open queue. Decides how "approve" is persisted and who may do it (see FI-002).
  _Discovered: Phase 2 backlog (PH2-001) · 2026-08-17_
  _Candidate command: `/mb-van FI-005`_

- **FI-006** — **User responsibility zones without a Waze cookie.** A user draws and saves a polygon
  (e.g. half an oblast) on the map and sees problems only within it, or switches back to the whole
  country; `problems` filtered via `ST_Within(problems.geom_point, zone)`. Must work without a Waze
  cookie — a plain saved area, not an editor's managed area. Decide zone storage, overlap rules and
  how the viewport-scoped summary interacts with it.
  _Discovered: Phase 2 backlog (PH2-002) · 2026-08-17_
  _Candidate command: `/mb-van FI-006`_

- **FI-007** — **Managed-areas filter from the editor's Waze profile.** Import the editor's
  `managedAreas` (Features `managedAreas=true` / WME SDK) so they become ready-made zones for the
  problems filter; a user may paste their own cookie for this, but that cookie must never be used for
  country scanning. Depends on the auth model (FI-002) and the zone model (FI-006).
  _Discovered: Phase 2 backlog (PH2-003) · 2026-08-17_
  _Candidate command: `/mb-van FI-007`_

- **FI-008** — **EV charging station cross-check against belcharge.by.** Compare Waze charging-station
  venues with belcharge.by: `POST https://belcharge.by/api/map/locations` with `{}` returns 1192
  stations as JSON `{name, latitude, longitude, isActive, provider, address, id}` (TLS chain is
  incomplete — fetch with relaxed CA or bundle the intermediate). Match category `CHARGING_STATION`
  within ~150–300 m and flag: official station missing in Waze, Waze charging venue with no official
  station, inactive station still mapped. Blocked on venue ingestion first (FI-004).
  _Discovered: user idea · 2026-08-17 · blocked on FI-004_
  _Candidate command: `/mb-van FI-008`_

## Checks roadmap

Legacy SQL reference: `git show main:backend-php/application/models/api/Segment.php`.

**Ready now** (need only data we already ingest):

- CH-01 without-speed: drivable direction with no speed limit
  (`fwd_direction AND fwd_max_speed IS NULL/0`, same for rev).
- CH-02 low-lock: lockRank below the road-type minimum (Ramp/Minor Hwy < 2,
  Freeway/Major Hwy < 3) — thresholds per-country config.
- CH-03 short-segment: length < 5 m.
- CH-04 name-without-city: street name contains a street word (улица/
  проспект/переулок/проезд/площадь/шоссе/тракт/vulica…) but the street has
  no city (legacy withNameWithoutCity).
- CH-05 unpaved: flags in (16, 17, 48) — review flag semantics first.
- CH-06 reverse-only: fwdDirection=false AND revDirection=true (B→A only —
  should be normalized A→B in WME).
- CH-07 toll-flag: fwd/revToll on a drivable direction (listing/review).
- CH-08 new-segment: updatedBy = -1 (never touched since auto-creation) —
  re-verify the sentinel value against the current API first.
- CH-09 street-id-fragmentation (= PH2-009): same street name (same city or
  no city) mapped to different street IDs along one road.
- CH-10 route-number-alternate-with-city (user, 2026-08-14): a settlement
  street (e.g. "улица Заречная" in a village) carries an ALTERNATE street
  that is a route number (М1/Р23/Е30…). That alternate must be city-less:
  flag alternates whose street name matches a route-number pattern but
  whose street row has a city. Ideally also verify continuity — the
  alternate's street ID should be the same street that enters and leaves
  the settlement (ties into CH-09). Data needed: segments.street_ids jsonb
  (already ingested) + streets/cities.

**Blocked on connections completeness** (Features truncates `connections`
on our tile sizes — re-verify payload on ≤0.08° tiles first, see
docs/waze-api.md):

- CH-11 not-connected: segment with no outgoing allowed turn (legacy
  notConnected).
- CH-12 without-turns: all outgoing turns disallowed in a drivable
  direction (legacy withoutTurns; needs navigable=false rows).

**Camera-related** (see PH2-011 in Closed):

- CH-13 average-speed-camera listing: fwd/revFlags = 1 segments as a
  browsable layer; cross-check against speed-control.by zones.

**Implemented (closed):** CH-01 without-speed, CH-02 low-lock, CH-03 short-segment,
CH-04 name-without-city, CH-05 unpaved, CH-06 reverse-only, CH-07 toll-flag,
CH-08 new-segment, CH-09 street-id-fragmentation, CH-10 route-alternate-with-city,
plus speed-in-settlement, unconnected-crossing, and the four camera checks from
PH2-011 (avg-zone-not-flagged, avg-flag-without-zone, official-camera-missing,
waze-camera-unofficial). Unpaved and toll are implemented but disabled in
`server/config/countries/belarus.json`.

## Closed

- **PH2-011 closed (2026-08-17, `feat: harvest enforcement cameras`, `fix: match speed cameras only`)** —
  **Original record:** Official Belarus camera cross-check (user idea, 2026-08-14): compare Waze cameras
  and average-speed zones against the official source speed-control.by/equipment-ru.html. The page
  embeds three Yandex Map Constructor maps (stationary sensors, 72 average-speed LineString zones,
  monitoring equipment); checks to build: official stationary camera with no Waze camera nearby (and
  vice versa), official average-speed zone whose overlapping Waze segments lack the flag, and
  Waze-flagged segments outside any official zone. **Done:** registry imported into `official_cameras`
  (`POST /api/cameras/import-official`), Waze cameras harvested from `permanentHazards` type 10 into
  `waze_cameras`, four checks enabled, SPEED-only matching with ~400 m tolerance; session validation
  probes Features and credential-less login via persistent browser profile + hourly cookie harvest.
  **Verified:** country-wide results — 106 official speed cameras missing in Waze, 313 Waze speed
  cameras with no registry point, 8 unmapped average-speed zones, 65 stale average-speed flags.
  _Closed: 2026-08-17 (`PH2-011`)_

- **PH2-009 closed (2026-08-14, `CH-09`)** — **Original record:** Street identity fragmentation
  check (user, 2026-08-14): a through road keeps one name but its street ID changes along the way;
  flag groups of segments where the same street name (same city or no city) maps to different street
  IDs. **Done:** implemented as `street-id-fragmentation` (CH-09) with empty-city normalization, 399
  country-wide splits (M-1 split into 16 IDs). **Verified:** full country scan results recorded in
  `memory-bank/progress.md`.
  _Closed: 2026-08-14 (`PH2-009`)_

- **PH2-004 closed (2026-08-14, `CH-01`…`CH-08`)** — **Original record:** Port remaining legacy
  checks: withoutSpeed, withLowLock, withoutTurns, notConnected, short, withNameWithoutCity, unpaved,
  withAverageSpeedCamera, new, revDirection, toll. **Done:** without-speed, low-lock, short-segment,
  name-without-city, unpaved, reverse-only, toll-flag, new-segment, street-id-fragmentation,
  route-alternate-with-city all live in `server/src/checks/checks/`; `withoutTurns` and `notConnected`
  remain in the roadmap above (CH-11/CH-12, blocked on connections completeness); the
  average-speed-camera listing is CH-13; the camera cross-check shipped under PH2-011.
  **Verified:** 12 checks live at full-country scan (2026-08-14), 16 registered in
  `checks.module.ts`.
  _Closed: 2026-08-14 (`PH2-004`)_

- **M7 closed (2026-08-14, local full pass)** — **Original record:** Full Belarus pass — running
  locally; prod deploy postponed. **Done:** full country scan at full detail, 648 768 alive segments,
  184 408 km of roads, first pass ≈ 30 min at politeness pace (0.08° grid, 4 760 tiles incl. splits).
  Production deploy to `waze-scanner.ster.by` remains postponed by the user.
  _Closed: 2026-08-14 (`M7`; remaining deploy work tracked in `memory-bank/workflow.md` § Phases and deployment)_
