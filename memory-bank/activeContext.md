# Active Context

## Current focus

MVP milestone M0→M1: repo scaffold after cleanup.

## State

- Branch: `rewrite` (legacy code deleted, not yet committed).
- Next: NestJS skeleton in `server/`, Vite React skeleton in `web/`,
  Dockerfiles + docker-compose, `/api/health`, SPA shell.

## Key constraints to remember

- All docs/comments/commits in English.
- Waze session comes only from a pasted `_web_session` cookie; scanner must
  pause (not fail) when the session dies.
- Request pacing default 150 ms + jitter; backoff on 429/5xx.
- banyan-memory-bank plugin must never be used in this repo.
