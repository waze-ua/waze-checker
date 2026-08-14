---
model: sonnet
---

# VAN — Initialization & Entry Point

You are entering VAN mode. This initializes the Memory Bank system, analyzes the task, determines complexity, and routes to the appropriate workflow.

## Step 0: Handle Special Inputs

**If the user runs `/van` with no argument, or asks "what's left" / "what's in the backlog" (in any language):**

Read `memory-bank/backlog.md` and output:

```
BACKLOG — what's left

Tech Debt ([N] items):
  TD-001  [description]  → /van [route]
  ...

Feature Ideas ([N] items):
  FI-001  [description]
  ...

To pick one up: `/van TD-001`, or describe the task in your own words.
```

Then **stop** — do not proceed to Step 1. Showing the backlog IS the response.

---

## Step 1: Verify Memory Bank

Check that `memory-bank/` exists with the required files. If any are missing, create them with empty/default content:

- `memory-bank/tasks.md` — active task tracking
- `memory-bank/activeContext.md` — current focus
- `memory-bank/progress.md` — implementation status
- `memory-bank/projectbrief.md` — project foundation (create if absent)

## Step 2: Read Current State

Read the following files to understand current context:
- `memory-bank/tasks.md`
- `memory-bank/activeContext.md`
- `memory-bank/backlog.md` — existing tech debt and feature ideas (check if the new task resolves any item)
- `memory-bank/projectbrief.md` (if exists)
- `memory-bank/techContext.md` (if exists)
- `memory-bank/systemPatterns.md` (if exists)

**If the task description matches a backlog item** (e.g. user says `/van TD-001` or describes something already in backlog): note it in the task record and mark it as "in progress" in the backlog context. The item will be moved to `## Closed` during `/archive`.

## Step 2.3: Module Path Detection

**If the argument to `/van` is a module path** (e.g., `server/src/scanner`, `web/src/features/map`) — this is a request to bring that existing module up to current standards. Treat it as a full-cycle task:

1. Read the current source files for that module
2. Check for rule violations: missing DTO validation, business logic in controllers, raw SQL where the TypeORM query builder fits, untyped API responses on the web side, components mixing data fetching with rendering (no TanStack Query hook extraction), missing error/loading states, etc.
3. Set complexity to **Level 3** and route to **`/plan` → `/creative` → `/build`** — analyze → design decisions → implement per rules → tests → changelog
4. Note: the requirements for the task are the current CLAUDE.md + project conventions applied to the existing code

This means `/van server/src/scanner` → reads the current scanner module → identifies that it violates decomposition (queries inline in the controller) or error-handling rules → routes to `/plan` with requirements = current rules applied to the existing code.

---

## Step 2.5: Scan Relevant Files

Before rating complexity, **look at the actual code**. Extract file paths or module names from the task description and read the key files:

- If a specific file is mentioned → read it in full
- If a component/feature is mentioned → find and read the main file(s)
- If it's a bug → read the file where the bug likely lives

**Also assess backend scope:**
- Does the task need a new or modified API endpoint? → check `server/src/<module>/`
- Does it touch the DB schema? → check the TypeORM entities and migrations in `server/src/` (Postgres 16 + PostGIS; geometry columns and spatial indexes need a migration, never a hand edit)

This step is not optional. Complexity estimates made without seeing the code are guesses.

## Step 2.6: Clarifying Questions — Auto Mode (default)

**Auto mode is on by default for every skill in this workflow** (`/van`, `/plan`, `/creative`, `/build`,
`/reflect`, `/archive`, and anything they invoke) — this is a standing default, not something
that only turns on inside `/autopilot`. Apply the Autonomous Decision Rule below instead of stopping to
wait for an answer, unless the user is actively steering this specific task interactively and has asked
to be consulted (see "Read the room" below).

Identify ambiguity that would change scope, level, or routing:

| Ask when | Skip when |
|----------|-----------|
| Task goal or success criteria are unclear | Code scan answers the question |
| Scope boundaries unknown (in/out of task) | Project conventions give a clear default |
| Multiple valid interpretations of the request | Assumption is minor — document it instead |
| Missing constraints (app area, backwards compat, urgency) | |

### The Autonomous Decision Rule

At any point the table above would say "ask":

1. **A recommended option exists** — a default called out as "(Recommended)" (in an `AskUserQuestion`-shaped
   choice), an established codebase convention, or a documented precedent that clearly wins (same bug class
   already fixed elsewhere the same way, an existing pattern in a sibling file, etc.) → **pick it
   automatically.** Record it as a `### Assumptions` entry in `tasks.md` naming the choice and why.
   Continue.
2. **No recommended option exists — a genuine judgment call only the user can make** (a product/UX
   trade-off with no objectively-better answer, a scope decision that changes what gets built, a risk call
   on shared/live data with no safe default, anything where two reasonable engineers would disagree) →
   **do not guess, and do not leave the task half-open waiting for an answer nobody is there to give.**
   Back out cleanly using the same **Skip Procedure** `/autopilot`'s Step 3 defines (revert any files this
   task already touched, reset `tasks.md`/`activeContext.md` to their ready state, update the relevant
   `backlog.md` entry in place with `⏸ **Needs your decision**` plus the concrete question and candidate
   options, written the way an `AskUserQuestion` prompt would be framed) — then report plainly what's
   undecided and stop. The only difference from a batch `/autopilot` run: there's no next queue item to
   fall through to, so the invocation just ends here.

**Standing guardrails — always route to rule 1's recommended default, never to rule 2's "ask":**
- External Waze API sub-decisions — never run bulk/unbounded live scans against Waze endpoints as part of
  a task's verification. The recommended default is always fixtures or recorded responses in tests, with
  at most a small, rate-limited spot check against the live API. A task that seems to "need" a large live
  scan isn't itself ambiguous — flag it deferred with that reason and stop.
- Anything needing `git push`, `--force`, a destructive `git reset`/`clean`, editing an already-applied
  TypeORM migration, or wiping Postgres data (`docker compose down -v`, dropping tables) — never a
  recommended default; always rule 2.
- A fix only verifiable by mutating real records in the live dev DB with no revert path — use the revert
  path if one exists (patch, verify, revert via the same API). If none exists, "verify live" is
  best-effort, not blocking — land the fix on code-reading + test confidence and say so plainly in the
  record.

**Read the room:** auto mode is the default because most invocations of these skills happen unattended or
mid-flow, not because live back-and-forth is banned. When the user is actively in the conversation, working
hands-on on this one task, and the moment genuinely calls for their input, asking a real question is often
faster and better than a backlog round-trip — use judgment, this rule is a fallback default, not an
absolute prohibition on ever asking.

**How to ask, on the occasions it's the right call:**
- **Discrete choices** (2+ concrete options) → use the `AskQuestion` tool
- **Open gaps** → ask in chat; 1–3 focused questions per round
- Do not ask what you can infer from code or `memory-bank/`

**Gate:** Do not mark VAN complete while a **blocking** ambiguity remains unresolved by either an actual
answer or the Decision Rule above. Non-blocking assumptions → add `### Assumptions` in `tasks.md` and
proceed.

## Step 3: Analyze the Task

With the code in front of you, analyze the task to determine complexity:

| Level | Type | Description |
|-------|------|-------------|
| **1** | Quick Fix | Bug fix, typo, simple config — no design needed, < 1h |
| **2** | Simple Enhancement | Add a small feature or UI component, clear scope |
| **3** | Feature | New feature with multiple components, needs design decisions |
| **4** | System / Architecture | Cross-cutting changes, major refactor, multi-phase |

## Step 4: Update Memory Bank

Update `memory-bank/tasks.md` with:
```markdown
# Tasks

## Active Task

**Task ID:** `[kebab-case-id]`
**Complexity:** Level [1-4] — [Type]
**Status:** VAN complete

### Description
[Task description]

### Complexity Rationale
[Why this level was chosen]
```

Update `memory-bank/activeContext.md`:
```markdown
# Active Context

**Task:** [task-id]
**Focus:** [brief focus statement]
**Status:** VAN complete → ready for [next step]
```

## Step 5: Route Based on Complexity

After analysis, state:

> **VAN complete.** Complexity: Level [N] — [Type].
>
> - **Level 1:** Proceed directly with `/build`.
> - **Level 2:** Run `/plan` to create implementation plan, then `/build`.
> - **Level 3:** Run `/plan` → `/creative` → `/build`.
> - **Level 4:** Run `/plan` → `/creative` → `/build` → `/reflect` → `/archive`.

**When a task is Level 3:**
- Creating or significantly changing a user-visible screen (map view, scan results, analysis panels)
- Rewriting an existing module to comply with current rules (decomposition, typed DTOs, query extraction, error/loading states)
- New scanner/analysis pipeline stages or new API surface spanning server and web

**Module rewrite via `/van <module-path>`:** when given an existing module path, `/van` identifies violations and routes to `/plan` with requirements = current rules applied to the existing code. The rest of the cycle then runs per the routing above.

---

**Usage:** `/van [task description]`
