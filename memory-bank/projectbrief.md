# Project Brief — waze-checker (rewrite)

## Project Overview

Full rewrite (branch `rewrite`) of an old Waze road-graph scanner/analyzer.
The tool periodically downloads the Waze editable map graph (segments, nodes,
connections) for a whole country via the WME Descartes API, stores it in
PostGIS, runs quality checks, and shows problems in an admin SPA.

Old product (PHP/CodeIgniter + MySQL + Ember 2.18, 2019–2022) is dead: the
Waze API changed, auth was manual cookie pasting via CLI, no rate limiting,
no per-segment history. The old code was removed on this branch; reference
only via `git show main:...`.

## Goals

1. Working country-wide scanner (Belarus first; Lithuania/Latvia later —
   one server instance per country, config-driven, zero code per country).
2. Checks engine. MVP: speed limits in settlements (expected 60/40, flag ≥90)
   and unconnected crossing segments (same level, geometries intersect, no
   shared node).
3. Admin SPA: Settings (Waze session, scanner control), Problems, Segments.
4. Humane Waze auth: paste `_web_session` in a modal once; server validates
   via /login/get and keeps the session alive.
5. Phase 2: scan-diff history (added/changed/removed segments, approve flow,
   highlight Primary/Highway changes), user responsibility zones, managed
   areas filter, remaining ~13 legacy checks.

## Repository Structure

- **Type**: Poly-repo, single repo with server/ + web/ subprojects
- **Branch**: `rewrite` (main still holds the legacy product)
- Layout: `server/` (NestJS), `web/` (React+Vite), `deploy/`, `docs/`, `memory-bank/`

## Git Configuration

- **Provider**: GitHub (`git@github.com:waze-ua/waze-checker.git`)
- **Default Branch**: main; work happens on `rewrite`
- **Archive Strategy**: push feature branches, merge into `rewrite`

## Key Reference Projects (read-only)

- `waze-nca-scanner` repo (`ixxvivxxi/waze-nca-scanner`) — tile-queue scanning
  engine to port (quad-split, self-pacing scheduler, polygon math)
- `waze-issues` repo — deploy pattern (docker-compose+nginx), api-key guard
- `git show main:backend-php/application/models/api/Segment.php` — legacy 15
  check definitions

## Key Docs

- `docs/waze-api.md` — verified Waze API facts (endpoints, auth, response shape)
