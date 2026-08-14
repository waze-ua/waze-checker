---
model: haiku
---

# REFLECT — Task Reflection

You are entering REFLECT mode. Review the completed implementation and document lessons learned.

## Step 1: Verify Tests Pass

Run the full test suite for the side(s) this task touched:

```bash
cd server && npm test
cd web && npm test
```

If any tests fail — **stop**. Do not proceed with reflection. Tell the user which tests failed and ask them to fix the failures before running `/reflect` again.

Only continue to Step 2 when all tests pass.

## Step 2: Verify Prerequisites

Read `memory-bank/tasks.md`. Confirm BUILD is complete.

If not, direct the user to run `/build` first.

## Step 3: Read Implementation Record

- `memory-bank/tasks.md` — full task record with plan and build results
- `memory-bank/progress.md` — implementation status and observations
- `memory-bank/creative/creative-*.md` — design decisions (Level 3-4)

## Step 4: Structured Reflection

### Level 1
Quick review:
- What was the bug?
- What was the fix?
- Was it verified?

### Level 2
- What was planned vs. what was actually implemented?
- What went well?
- What was harder than expected?
- What would you do differently?

### Level 3-4
Comprehensive review:
- **Summary:** What was built?
- **Plan vs. Reality:** How closely did the implementation follow the plan? List any significant deviations.
- **What Went Well:** Technical wins, good decisions, smooth phases
- **Challenges:** What was harder than expected? Where did you get stuck?
- **Lessons Learned:** Non-obvious insights for future tasks in this codebase
- **Process Improvements:** Anything about the workflow itself to improve
- **Technical Improvements:** Follow-up refactors or known gaps to address later

## Step 5: Create Reflection Document

Create `memory-bank/reflection/reflection-[task_id].md`:

```markdown
# Reflection: [Task Name]

**Task ID:** [task-id]
**Date:** [date]
**Complexity:** Level [N]

## Summary
[What was built / fixed]

## What Went Well
- ...

## Challenges
- ...

## Lessons Learned
- ...

## Process Improvements
- ...

## Technical Improvements / Follow-ups
<!-- List deferred work: shortcuts taken, known violations, patterns to migrate later.
     These become Tech Debt entries in backlog.md during /archive. -->
- ...

## Feature Ideas
<!-- Improvements or capabilities noticed during implementation but out of scope.
     These become Feature Idea entries in backlog.md during /archive. -->
- ...

## Next Steps
- ...
```

## Step 6: Update Memory Bank

In `memory-bank/tasks.md`, update status:
```
**Status:** REFLECT complete
```

## Step 7: State Next Step

> **REFLECT complete.** Reflection saved to `memory-bank/reflection/reflection-[task_id].md`.
>
> Run `/archive` to finalize task documentation.

---

**Usage:** `/reflect`
