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

## Production deploy — waze-checker.ster.by

Runs on the VPS (`ster@95.128.71.94`) next to the sibling waze apps, using the
shared PostGIS container `main-postgres` (Docker network `postgres_app-network`).

- Host: `/home/ster/waze-checker` (branch `rewrite`), compose in `deploy/`.
- GitHub Actions (`.github/workflows/deploy.yml`) builds `ghcr.io/waze-ua/waze-checker`
  (API) and `ghcr.io/waze-ua/waze-checker-web` (nginx + SPA) on every push to
  `rewrite` that touches `server/`, `web/` or `deploy/`, then SSHes to the VPS and
  runs `deploy/deploy.sh`. The GHCR packages are private, so the VPS pulls them
  only after `docker login ghcr.io`; without a login `deploy.sh` falls back to a
  local `docker compose build`.
- The API image ships a headless Chromium (playwright-core browser + shared
  libraries) for hourly credential-less Waze session renewal from the profile.
- VPS secrets in `deploy/.env.prod` (not committed): `DATABASE_URL`, `ADMIN_API_KEY`,
  `HOST_HTTP_PORT=8098`.
- Host nginx vhost `deploy/nginx-waze-checker.conf` proxies 443 → `127.0.0.1:8098`;
  the web container serves the SPA and proxies `/api/` to the API container.
  Install the vhost and certificate once with `deploy/install-nginx.sh` (needs sudo).
- Database `waze_checker_by` with role `waze_checker` is created once on
  `main-postgres`; migrations run automatically on API container start.
- Waze session: paste `_web_session` in Settings, or copy the persistent Chromium
  profile to `deploy/data/waze-profile` so hourly headless renewal works.
