---
model: sonnet
---

# BUILD — Code Implementation

You are entering BUILD mode. Implement the planned changes following the implementation plan and (if applicable) creative phase decisions.

## CRITICAL: Continuous execution rule

**BUILD runs all steps to completion in a single response chain.** After any sub-step (backend phase, frontend phase, test run) finishes, you MUST immediately continue to the next step — do not wait for user input, do not stop. Stopping early is a failure. The only valid stopping point is after Step 7 ("State Next Step").

## Step 1: Verify Prerequisites

Read `memory-bank/tasks.md`. Confirm:
- Active task exists
- Planning is complete (Level 2-4)
- For Level 3-4: creative documents exist in `memory-bank/creative/`

If prerequisites are missing, direct the user to run `/plan` (or `/creative`) first.

## Step 2: Read All Context

- `memory-bank/tasks.md` — implementation plan and checklists
- `memory-bank/activeContext.md` — current focus
- `memory-bank/creative/creative-*.md` — design decisions (Level 3-4)
- Relevant source files as needed

## Step 3: Implement

Scale the approach to complexity.

> **Backend (server/):** NestJS 11 + TypeORM 0.3 + Postgres 16/PostGIS. Follow module conventions: controller (thin, routing + DTO validation) / service (business logic, queries) / DTOs with class-validator / entities + generated migrations for any schema change. Never edit an already-applied migration.
>
> **Frontend (web/):** React 18 + Vite + TypeScript. Data fetching goes through TanStack Query hooks (one hook per endpoint, typed against server DTOs); map rendering through MapLibre GL sources/layers. Components get `data-testid` selectors for anything tests will target, and explicit loading / empty / error states.
>
> **BLOCKING REQUIREMENT — Verification gate:** After every phase, run the checks for the side(s) touched — server: `cd server && npm run lint && npm test && npm run build`; web: `cd web && npm run lint && npm test && npm run build`. All must pass before the next phase starts. Do not skip.

### Level 1 — Quick Fix
1. Read the relevant code
2. If backend: implement the targeted fix in the NestJS controller/service
3. If frontend: implement the targeted fix in the React component/hook
4. Run tests covering the changed area (`cd server && npm test` / `cd web && npm test`)
5. Verify the fix resolves the issue
6. → Continue to Step 4

### Level 2 — Simple Enhancement
1. Review the build plan from `memory-bank/tasks.md`
2. **Print a checklist** of all plan steps before starting — verify each is ticked off before moving to Step 4
3. For each backend step: implement NestJS changes (controller, service, DTO, migration if needed)
4. For each frontend step: implement React components + TanStack Query hooks per the plan
   - Cover ALL changed files and ALL planned `data-testid` selectors
5. Write/update tests for the changed area (server Jest specs; web Vitest + Testing Library)
6. Run verification: server `cd server && npm run lint && npm test && npm run build`; web `cd web && npm run lint && npm test && npm run build` — all must pass
7. Update `memory-bank/tasks.md` with progress
8. → Continue to Step 4

### Level 3-4 — Feature / System
Work phase by phase as defined in the plan.

For **each phase**:

**Backend sub-phase (if the phase has backend changes):**
1. Implement NestJS controller / service / DTO / entity + migration changes
2. Verify the endpoint returns expected data via server tests (or a manual curl against the local server)

**Frontend sub-phase:**
1. Implement the component tree + query hooks per the plan and creative decisions
2. Immediately after: write the planned tests (components, hooks, edge/error states)
3. Run tests: `cd web && npm test` (and `cd server && npm test` if the phase touched server)
4. Gate: do NOT proceed to the next phase until all tests pass
5. Document results in `memory-bank/tasks.md` and mark phase complete

After all phases:
- Run the full verification on both sides that were touched (lint + test + build)
- Verify all success criteria from the plan
- Document any deviations
- → Continue to Step 4

## Step 4: Changelog (Level 2-4)

Append to `CHANGELOG.md` in project root (create if absent):

```markdown
## [Unreleased]

### Added / Changed / Fixed
- **<module>:** <what changed — one sentence>
  - Backend: <or "—">
  - Frontend: <components>
  - Tests: <N tests>
```

## Step 5: Browser Verification (Level 2-4 with frontend changes)

Check the dev server before testing:
```bash
pgrep -f "vite" | head -1
```

If running — open `http://localhost:5173/<route>` in Chrome using browser tools, walk the golden path (including the map view if the change touches it), take a screenshot. If the extension is unavailable, state so explicitly — do not claim "tested".

## Step 6: Update Memory Bank

After implementation:

Update `memory-bank/tasks.md`:
```markdown
**Status:** BUILD complete

### Build Results
- [What was implemented]
- Tests: [X/Y pass]
- Deviations: [any changes from plan, or "none"]
```

Update `memory-bank/activeContext.md`.

## Step 7: State Next Step

> **BLOCKING REQUIREMENT:** Every BUILD response MUST end with the block below — no exceptions, no matter how simple the task or how many sub-steps ran. If tests pass and memory bank is updated but this block is missing, the BUILD is incomplete.

Output exactly:

> **BUILD complete.**
>
> Next: `/reflect` — review the implementation and capture lessons learned.

---

**Usage:** `/build`
