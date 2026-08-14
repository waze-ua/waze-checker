# Waze WME API — Verified Facts

Captured live through WME (www.waze.com, env=row) on **2026-08-14**, rank 4 account.
Every data request requires the `_web_session` cookie (see "Authentication").

## Main data endpoint: Features

```
GET https://www.waze.com/row-Descartes/app/Features
```

Parameters:

| Parameter | Example | Notes |
|---|---|---|
| `bbox` | `27.55,53.89,27.58,53.91` | `west,south,east,north` (lon,lat) |
| `language` | `en` / `ru` | |
| `v` | `2` | |
| `apiV2` | `true` | new response format |
| `zoomLevel` | `14`…`17` | WME sends its zoom; little effect on data but worth passing |
| `roadTypes` | `1,2,3,4,5,6,7,8,10,15,16,17,18,19,20,22` | verified full list. **Type 14 (present in the legacy scanner list) is now invalid** → 400 "Contains an invalid road type number". WME itself sends `2,3,4,6,7,15` at mid zoom |
| `requestUUID` | uuid v4 | WME generates one per request; optional |

Optional layer flags (all `=true`): `roadClosures`, `cameras`, `mapComments`,
`restrictedDrivingAreas`, `railroadCrossings`, `managedAreas`,
`permanentHazards`; POIs: `venueLevel=3&venueFilter=1,1,1,1`.

### Response

Top-level collections (each `{objects: [...]}`; actual set depends on flags):

```
users, segments, nodes, connections, streets, cities, states, countries,
venues, junctions, bigJunctions, roadClosures, turnClosures,
majorTrafficEvents, permanentHazards, userAreas, restrictedEditingAreas, signTypes
```

Errors use an envelope: `{"errorLevel":"ERROR","errorList":[{"code":100,"details":"user is not logged in."}]}`.
Code 100 = session dead/missing. Code 400 = invalid parameters.

### Segment fields (live sample, id 303455990)

```json
{
  "id": 303455990, "roadType": 2, "routingRoadType": null,
  "virtualNodeIDs": [], "separator": false, "lockRank": 0,
  "createdBy": 21459812, "createdOn": 1388151414433,
  "updatedBy": 12589995, "updatedOn": 1749476547207,
  "fwdDirection": true, "revDirection": true,
  "fromNodeID": 220489387, "toNodeID": 247948486,
  "primaryStreetID": 42269020, "streetIDs": [36039758],
  "geometry": {"type": "LineString", "coordinates": [[28.4137, 55.0036], ...]},
  "fwdMaxSpeed": 90, "revMaxSpeed": 90,
  "junctionID": null, "hasHNs": false, "hasClosures": false,
  "length": 2856, "fwdToll": false, "revToll": false,
  "restrictions": [], "parkingRestrictions": [],
  "permissions": -16417, "suggestionPermissions": -16417,
  "crossroadID": null, "fromCrossroads": [], "toCrossroads": [],
  "fromLanesInfo": null, "toLanesInfo": null, "pathIds": [],
  "flags": 0, "allowNoDirection": false,
  "fwdTurnsLocked": true, "revTurnsLocked": true,
  "fwdFlags": 0, "revFlags": 0, "level": 0
}
```

`users.objects[]`: `{id, userName, rank, globalEditor}` (rank is 0-based: 4 = level 5).

### Connections shape (live-verified 2026-08-14)

`connections` is NOT an `{objects: []}` collection but a nested map keyed by
segment id + travel direction (`f` = A→B forward, `r` = B→A reverse):

```json
{
  "60113192r": {
    "312078416r": {
      "navigable": true,
      "restrictions": [],
      "turnGuidance": null,
      "instructionOpCode": null,
      "mapEntityGuidance": [{"type": "TRAFFIC_LIGHT", "id": 2916052, "...": "..."}],
      "junctionID": 50430,
      "segmentPath": [79564180]
    }
  }
}
```

Outer key = from-segment+direction, inner key = to-segment+entry-direction,
`navigable: false` marks a forbidden turn (needed for the withoutTurns check).

### Header quirk

`GET /login/get` returns **HTTP 406** when the request carries
`Accept: application/json` — send no Accept header at all. A User-Agent
alone is fine.

## Authentication

- WME login is now **passwordless**: email → verification code, or Google SSO.
  Programmatic username/password login is impossible. The session can only be
  obtained from a logged-in browser (DevTools → Application → Cookies →
  `_web_session`).
- Cookies: `_web_session` (primary, httpOnly), `_csrf_token`. TTL ~24 hours.
  www.waze.com and beta.waze.com have separate sessions.
- Validation/renewal: `GET https://www.waze.com/login/get` with the cookie.
  Response: `{"reply":{"error":0,"message":"<userName>","user_id":…,"rank":4,
  "email":…,"session_age":…,"login":true}}`. The server may return a fresh
  `set-cookie` — persist it (the refreshCookie mechanic from the legacy scanner).

## "Editing region" (managed areas)

- Features with `managedAreas=true` → `userAreas`, `restrictedEditingAreas` collections.
- From the WME SDK (userscript): `getWmeSdk({...}).State.getUserInfo()` →
  `{isAreaManager, isCountryManager, managedAreas: [{id, name}], rank, userName}`.

## Other endpoints (not used by the scanner, for reference)

- WME problems/URs/suggestions moved to **gRPC-web (binary protobuf)**:
  `POST /row-Descartes/grpc/com.waze.mapeditor.web.api.MapEditorWebServer/`
  `{searchMapProblems, searchMapUpdateRequests, searchMapSuggestions, listOnlineEditors}`.
  Hard to parse without .proto files — not used.
- `POST /row-Descartes/app/v1/Issues/Search/{List,Map}` — JSON (users/venues/mapIssues…),
  intermittently returns 503.
- Road tiles (PNG): `https://www.waze.com/row-tiles/editor/roads/{z}/{x}/{y}/tile.png`.
- Editor deep link: `https://www.waze.com/editor?env=row&lon=…&lat=…&zoom=…&segments=<id>`.
- Editor profile: `https://www.waze.com/user/editor/<userName>`.

## Bbox size limit (measured 2026-08-14)

Features silently DROPS part of the data on large bboxes: a 0.4×0.4 deg
fetch over Minsk returned 12 280 segments while the union of its four
0.2-deg quarters returned 13 594 (≈10% loss, no error). A 0.2×0.2 deg
fetch matches the union of its 0.1-deg quarters exactly (0 missing) even
over dense Minsk. Conclusion: **0.2 deg is the safe maximum tile size**;
never fetch larger bboxes for scanning, or removal detection will
soft-delete segments that Waze simply omitted.

## Throttling

Official limits are unknown. Operational experience shows ~100 ms delays
between requests are tolerated fine. Scanner default is `REQUEST_DELAY_MS=150`
(+jitter); on 429/5xx apply exponential backoff up to 30 min; on error code
100 pause the scanner until the session is refreshed.
