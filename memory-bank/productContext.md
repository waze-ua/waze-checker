# Product Context — waze-checker (rewrite)

## Who is it for

Waze map editors (community volunteers) who curate a country or an area
within it. Primary user: a rank-4+ editor maintaining Belarus.

## What problem it solves

WME has no country-wide quality dashboard. Editors need to systematically
find map defects: wrong speed limits in settlements, segments that cross at
the same level without a junction, low locks on important roads, etc. The
tool scans the whole country on a schedule and turns the graph into an
actionable problem list with deep links back into WME.

## Personas & flows

- **Country curator**: opens Problems, filters by check, fixes items in WME
  via deep links, marks intentional cases as approved.
- **Area curator (phase 2)**: draws a responsibility zone on the map (or uses
  the Waze managed area) and works only their zone's problems.
- **Change reviewer (phase 2)**: reviews the diff feed — segments
  added/removed/changed since the last pass, especially on Primary/Highway
  road types — and approves or investigates.

## Non-functional requirements

- Be a polite API citizen: ~150 ms between requests, backoff on errors,
  single Waze account per instance, full country pass spread over days.
- Session care: `_web_session` lives ~24 h; the server auto-renews it and the
  UI makes re-pasting painless when it dies.
- One country per server instance; adding a country is config-only.

## Deep links

- Segment in WME: `https://www.waze.com/editor?env=row&lon=…&lat=…&zoom=…&segments=<id>`
- Editor profile: `https://www.waze.com/user/editor/<userName>`
