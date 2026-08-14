# Tech Context — waze-checker (rewrite)

## Technology Stack

| Layer | Tech |
|---|---|
| API server | NestJS 11, TypeScript, TypeORM 0.3 (migrations only, `synchronize: false`) |
| Database | Postgres 16 + PostGIS (`postgis/postgis:16-3.4` image), one DB per country (`waze_checker_by`) |
| Frontend | React 18 + Vite + TypeScript, Tailwind CSS + shadcn/ui (Radix), TanStack Query, react-router, MapLibre GL |
| Deploy | docker-compose per country instance, nginx (SPA + `/api` proxy), certbot TLS on VPS. Production host: `ster@95.128.71.94`, domain `waze-scanner.ster.by`, shared PostgreSQL service on the host — follow the layout of the other projects deployed there |
| Upstream | Waze WME Descartes API (see `docs/waze-api.md`) |

## Development Commands

- Server: `cd server && npm run start:dev` · lint `npm run lint` · tests `npm test` · build `npm run build`
- Migrations: `cd server && npm run migration:run` (TypeORM data-source in `src/data-source.ts`)
- Web: `cd web && npm run dev` · lint `npm run lint` · tests `npm test` · build `npm run build`
- Full stack locally: `docker compose up` (postgis + api + web)

## Conventions

- **All documentation, code comments, commit messages, and identifiers are in
  English. Not a single word of Russian anywhere in the repo.**
- Schema changes only via TypeORM migrations.
- Geometry columns: `geometry(LineString,4326)` / `geometry(Point,4326)` with GiST indexes.
- Env-driven config; per-country config file `server/config/countries/<code>.json`.

## Key Environment Variables

`DATABASE_URL`, `PORT`, `ADMIN_API_KEY`, `COUNTRY=belarus`,
`WAZE_BASE=https://www.waze.com`, `WAZE_SERVER=row-Descartes`,
`REQUEST_DELAY_MS=150`, `HTTP_TIMEOUT_MS=45000`, `SCAN_FULL_PASS_DAYS`,
`SCAN_TILES_PER_RUN`, `SCAN_RESCAN_AFTER_MS`, `SCANNER_SATURATED_AT=3000`,
`MAX_QUAD_DEPTH=6`, `SCAN_CRON` (optional override).
