# waze-checker

Country-wide Waze map quality scanner and analyzer (full rewrite — this
branch replaces the legacy PHP/Ember product that lives on `main`).

The tool periodically downloads the Waze editable map graph (segments, nodes,
turn connections) for a configured country through the WME Descartes API,
stores it in PostGIS, runs quality checks, and serves an admin SPA with the
problem list, segment browser, and deep links back into the Waze Map Editor.

## Layout

| Path | What |
|---|---|
| `server/` | NestJS 11 API + scanner (TypeORM, Postgres 16 + PostGIS) |
| `web/` | React 18 + Vite admin SPA (Tailwind + shadcn/ui, MapLibre GL) |
| `deploy/` | docker-compose + nginx, one instance per country |
| `docs/` | `waze-api.md` (verified API facts), architecture notes, runbook |
| `memory-bank/` | project knowledge base for the AI workflow commands |

## MVP scope

- Scanner for Belarus (config-driven: new country = new JSON + GeoJSON, no code)
- Checks: speed limits in settlements (expected 60/40, flag ≥ 90) and
  unconnected same-level crossing segments
- Admin pages: Settings (Waze session, scanner control), Problems, Segments

## Waze authentication

WME login is passwordless (email code / Google SSO), so the scanner cannot
log in by itself. Paste your `_web_session` cookie in Settings once — the
server validates it via `/login/get`, shows your editor name/rank, and keeps
the session alive. When it eventually dies, the UI shows a banner and pauses
scanning until you paste a fresh one. See `docs/waze-api.md`.

## Development

```bash
# API
cd server && npm install && npm run start:dev
# SPA
cd web && npm install && npm run dev
# Full stack
docker compose up
```
