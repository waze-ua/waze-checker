---
model: opus
---

# PLAN — Task Planning

You are entering PLAN mode. Create a detailed implementation plan based on the task in `memory-bank/tasks.md`.

## Step 1: Read Context

Read all relevant Memory Bank files:
- `memory-bank/tasks.md` — task description and complexity level
- `memory-bank/activeContext.md` — current focus
- `memory-bank/projectbrief.md` (if exists)
- `memory-bank/techContext.md` (if exists)
- `memory-bank/systemPatterns.md` (if exists)

If no active task is found, tell the user to run `/van` first.

## Step 2: Explore Codebase

Read relevant source files to understand the existing structure before planning. Focus on:
- Files that will be modified
- Related components, services, utilities
- Existing patterns to follow

## Step 2.5: Clarifying Questions — Auto Mode (default)

**Auto mode is on by default** (see `/van`'s "Auto Mode" section for the full Autonomous Decision Rule and
standing guardrails) — apply it here instead of stopping to wait for an answer, unless the user is actively
steering this task interactively.

Identify gaps that would change the plan, file list, or success criteria:

| Ask when | Skip when |
|----------|-----------|
| Acceptance criteria or MVP scope are unclear | Plan follows an obvious existing pattern |
| Multiple valid approaches with different trade-offs | Technical choice is dictated by codebase |
| Dependency on external system/API not visible in code | Creative phase will cover design choices |
| Priority or phasing unclear (what ships first) | |

At any point the table would say "ask": a recommended default (established pattern, obvious approach) →
pick it, record it under `### Assumptions` in `tasks.md`, continue. A genuine trade-off with no clear
winner (e.g. "multiple valid approaches" with real, different consequences) → don't guess — that belongs
in `/creative`, not here; note it as a creative phase to run, or if it's blocking even the plan's shape,
back out via `/van`'s Skip Procedure (same as `/autopilot`'s Step 3) and flag it in `backlog.md`.

**How to ask, on the occasions it's the right call:**
- **Discrete choices** → `AskQuestion` (short option labels; explain trade-offs in the prompt)
- **Open gaps** → chat; 1–3 concrete questions per round
- Reference code: "In `path/file` … — should we …?"

**Gate:** Do not mark PLAN complete while a **blocking** question remains unresolved by either an actual
answer or the Decision Rule above. Record answers and non-blocking assumptions in `memory-bank/tasks.md`,
then continue.

## Step 3: Create Implementation Plan

Scale the plan to the complexity level:

### Level 2 Plan
```markdown
### Implementation Plan

**Files to modify:**
- `path/to/file.ts` — [what changes]

**Steps:**
1. [Step]
2. [Step]

**Tests:**
- [ ] `server | Unit/e2e | path/to/spec` — [scenario: what call / what assertion]
- [ ] `web | Component | path/to/component` — [scenario / edge case]

**Success criteria:**
- [ ] [criterion]
- [ ] All tests pass
```

### Level 3 Plan
```markdown
### Implementation Plan

**Backend (if needed):**
- `server/src/<module>/<module>.controller.ts` — [new endpoints]
- `server/src/<module>/<module>.service.ts` — [queries, aggregations, PostGIS work]
- `server/src/<module>/dto/<name>.dto.ts` — [request/response shape + validation]
- `server/src/<module>/entities/<name>.entity.ts` + migration — [schema changes: yes/no — list if yes]

**Frontend components:**
- `web/src/features/<feature>/<Name>.tsx` — [purpose]
- `web/src/features/<feature>/hooks/use<Name>.ts` — [TanStack Query hook: endpoint, cache key]
- Map work (if any): `web/src/features/map/` — [MapLibre sources/layers touched]

**Dependencies:** [backend phase must complete before frontend can fetch real data]

**Phases:**
1. **Backend** (if needed) — [endpoint + DTO + migration]
   - [ ] [subtask]
2. **Frontend** — [components + query hooks + route wiring]
   - [ ] [subtask]
3. **Tests**
   - [ ] server | e2e | `<endpoint>` — [scenario: returns X for Y]
   - [ ] web | Component | `<Component>` — [scenario: renders X when Y]
   - [ ] web | Component | `<Component>` — [scenario: calls handler when user interacts]
   - [ ] web | Component | `<Component>` — [edge case: empty state / error state / loading]
   - `data-testid` selectors needed: [list key selectors to add to components]
4. **Docs + Changelog** (docs/ update if API or workflow changed)

**Creative phases needed:** [yes/no — list components needing design decisions]

**Success criteria:**
- [ ] [criterion]
```

### Level 4 Plan
Add architectural considerations, phased rollout, migration plan, and risk assessment to the Level 3 template.

## Step 4: Technology Validation

For Level 2-4: Document the technology choices and confirm dependencies are available. If a new package is needed, call it out explicitly.

## Step 5: Update Memory Bank

Append the plan to `memory-bank/tasks.md` under the active task. Mark planning as complete:

```
**Status:** PLAN complete
```

Update `memory-bank/activeContext.md` with current focus.

## Step 6: State Next Step

> **PLAN complete.**
>
> - If creative phases identified → run `/creative`.
> - Otherwise → run `/build`.

---

**Usage:** `/plan`
