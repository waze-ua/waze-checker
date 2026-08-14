---
model: opus
---

# CREATIVE — Design Decisions

You are entering CREATIVE mode. Perform structured design exploration for components flagged during planning.

## Step 1: Verify Prerequisites

Read `memory-bank/tasks.md` and confirm:
- Planning is complete (Status: PLAN complete)
- Creative phases are identified

If planning is not complete, tell the user to run `/plan` first.

## Step 2: Identify Components

List all components flagged for creative exploration from `memory-bank/tasks.md`.

## Step 3: Creative Phase for Each Component

For **each** flagged component, work through this structure:

---

🎨🎨🎨 ENTERING CREATIVE PHASE: [TYPE — Architecture | UI/UX | Algorithm]

**Component:** [Name]
**Requirements:** [What it must do]
**Constraints:** [Technical or design constraints — e.g. Waze API rate limits, PostGIS query cost, MapLibre rendering budget for large road graphs]

### Options

**If the choice is obvious** — describe a single option with rationale and move to Decision. Do not invent alternatives for the sake of format.

**If there is a real trade-off** — describe 2–3 options:

**Option A: [Name]**
- Description: ...
- Pros: ...
- Cons: ...

**Option B: [Name]**
- Description: ...
- Pros: ...
- Cons: ...

**Option C: [Name]** *(only if A and B are genuinely insufficient)*
- Description: ...

### Clarifying Questions — Auto Mode (default)

**Auto mode is on by default** (see `/van`'s "Auto Mode" section for the full Autonomous Decision Rule and
standing guardrails) — apply it here instead of stopping to wait for an answer, unless the user is actively
steering this task interactively.

Identify decisions that depend on user or business preference, not only on code:

| Ask when | Skip when |
|----------|-----------|
| Options differ in UX, workflow, or product impact | One option is clearly superior technically |
| Priority unclear (speed vs flexibility vs simplicity) | Trade-off is internal — document rationale |
| Domain rule not stated in task (what counts as a road-graph issue, scan area limits) | `/plan` or code already fixed the constraint |
| Stakeholder must choose between equally valid designs | |

At any point the table would say "ask": if one option has a documented precedent or a clearly-marked
"(Recommended)" default → pick it, record it under `### User Decisions` as an auto-applied assumption
(name the choice and why), proceed. If it's a genuinely **subjective** call with no technically-superior
option — a real product/UX preference only a person can set — don't guess: back out via the same Skip
Procedure `/autopilot`'s Step 3 defines (revert this component's own touched files if any, leave the
overall task's `### PLAN complete` status intact for the components that *did* get a decision), flag the
specific undecided component in `backlog.md` with `⏸ **Needs your decision**` and the concrete options,
and continue with the remaining components rather than blocking the whole creative pass on one subjective
call.

**How to ask, on the occasions it's the right call:**
- Present options **before** asking
- **Discrete preference** → `AskQuestion` with 2–4 options (recommended option first if applicable)
- **Missing context** → chat; tie each question to the option it unlocks
- Do not invent fake alternatives for the sake of format

**Gate:** Do not lock a **subjective** decision without either real user input or the Decision Rule above.
Technical-only choices → decide, document, proceed. Record user answers (or auto-applied defaults) under
`### User Decisions` in the creative doc.

### Decision

**Selected:** Option [X] — [Name]
**Rationale:** [Why this option wins given the requirements and constraints]

### Implementation Guidelines
- [Specific guideline 1]
- [Specific guideline 2]

🎨🎨🎨 EXITING CREATIVE PHASE

---

## Step 4: Save Design Document

Create `memory-bank/creative/creative-[feature_name].md` with all decisions from this session.

Structure:
```markdown
# Creative Phase: [Feature Name]

**Date:** [date]
**Task:** [task-id]

## [Component A]

### Decision: [Option chosen]
[Rationale]

### Implementation Guidelines
- ...

## [Component B]
...
```

## Step 5: Update Memory Bank

In `memory-bank/tasks.md`, update the active task status:
```
**Status:** CREATIVE complete
```

Add a reference to the creative document.

## Step 6: State Next Step

> **CREATIVE complete.** Design decisions documented in `memory-bank/creative/creative-[name].md`.
>
> Run `/build` to implement.

---

**Usage:** `/creative`
