---
model: haiku
---

# ARCHIVE — Task Archiving

You are entering ARCHIVE mode. Create comprehensive archive documentation and reset the Memory Bank for the next task.

## Step 1: Verify Prerequisites

Read `memory-bank/tasks.md`. Confirm:
- BUILD is complete
- Reflection document exists at `memory-bank/reflection/reflection-[task_id].md`

If reflection is missing, direct the user to run `/reflect` first.

## Step 2: Read All Task Documentation

- `memory-bank/tasks.md` — complete task record
- `memory-bank/reflection/reflection-[task_id].md` — reflection
- `memory-bank/progress.md` — implementation status
- `memory-bank/creative/creative-*.md` — design decisions (Level 3-4)
- `memory-bank/backlog.md` — existing tech debt and feature ideas (to append to, not overwrite)

## Step 3: Harvest Tech Debt and Feature Ideas

From the reflection document (`Technical Improvements / Follow-ups` and `Next Steps` sections), extract items that were explicitly deferred or noticed as potential improvements.

Categorize each item:
- **Tech Debt** — code that works but violates current rules, shortcuts taken under time pressure, or known structural issues (e.g. "decompose X", "migrate Y to new pattern", "remove stub Z")
- **Feature Idea** — UX improvement, new endpoint, or capability noticed during implementation (not required by the task)

**Update `memory-bank/backlog.md`:**
- Append new TD items under `## Tech Debt` with a unique `TD-NNN` ID (increment from the last existing one)
- Append new feature ideas under `## Feature Ideas` with `FI-NNN` ID
- Each entry format:
  ```
  - **TD-NNN** — [description]. [Context if needed.]
    _Discovered: [task-id] · [date]_
    _Candidate command: `/van [module-path-or-description]`_ (if obvious)
  ```
- If a backlog item from a previous task was resolved in this task — move it to `## Closed` with a note

**Do not duplicate** — check existing IDs before adding.

---

## Step 4: Create Archive Document

Create `memory-bank/archive/archive-[task_id].md`:

```markdown
# TASK ARCHIVE: [Task Name]

## Metadata
- **Task ID:** [task-id]
- **Completed:** [date]
- **Complexity:** Level [N] — [Type]

## Summary
[1-3 sentence overview of what was accomplished]

## Requirements
[What the task needed to accomplish — from the original description]

## Implementation

### Changes Made
[List of files modified / created / deleted with brief description of each change]

### Architecture Decisions
[Key decisions made, especially from creative phase — or "N/A" for Level 1-2]

### Testing
- Server tests: [X/Y pass]
- Web tests: [X/Y pass]
- Manual verification: [what was checked]

## Lessons Learned
[Key takeaways — pulled from reflection document]

## Tech Debt & Follow-ups Added to Backlog
[List the TD-NNN and FI-NNN IDs added to backlog.md in this archive. "None" if nothing new.]

## References
- Reflection: [`reflection/reflection-[task_id].md`](reflection/reflection-[task_id].md)
- Creative: [`creative/creative-[name].md`](creative/creative-[name].md) *(if applicable)*
```

## Step 5: Reset Memory Bank

**`memory-bank/tasks.md`** — clear the Active Task section, add a row to Recently Completed:

```markdown
# Tasks

## Active Task

*(none — use `/van` to start the next task)*

---

## Recently Completed

| Task ID | Completed | Archive |
|---------|-----------|---------|
| `[task-id]` | [date] | [`archive/archive-[task_id].md`](archive/archive-[task_id].md) |
| ... (keep previous rows) |
```

**`memory-bank/activeContext.md`** — reset:

```markdown
# Active Context

**Task:** *(none)*
**Focus:** —
**Status:** Ready for next task — use `/van`

## Notes
Last completed: `[task-id]` ([date]). [One sentence about anything worth noting for next session.]
```

**`memory-bank/progress.md`** — prepend a completed task summary block (keep existing history).

## Step 6: Git Commit

**BLOCKING:** Every successful `/archive` MUST create a local git commit of the task's work. Do not leave the task uncommitted. Do **not** `git push` unless the user explicitly asks.

1. Run `git status` and `git diff` — identify all files from this task (implementation, tests, `CHANGELOG.md`, Memory Bank archive/reflection/progress/tasks/activeContext/backlog updates).
2. Stage the task files. Never stage secrets (`.env`, credentials, etc.).
3. Commit with Conventional Commits via HEREDOC:
   - **No scopes** — `feat: ...` / `fix: ...` / `chore: ...`, never `feat(x): ...`
   - Subject describes the **completed task**, not "archive memory bank"
   - Example: `fix: dedupe segments in road-graph scan results`
4. Run `git status` after — working tree should be clean of this task's files. Report any leftover unrelated changes.
5. Include the commit subject (and short hash) in the completion block below.

If there is nothing to commit (already committed earlier in the task) — say so and skip; do **not** create an empty commit.

## Step 7: Confirm Completion + Hand Off to `/focus`

After the commit (or a confirmed skip), output just the completion block:

```
ARCHIVE complete. Task `[task-id]` archived.
Commit: `[short-hash]` [subject]
```

Then call `Skill({ skill: "focus" })` — it reads the now-reset `memory-bank/tasks.md` and
`memory-bank/backlog.md` and prints the current focus (active task, open module queue, or general
backlog) plus a recommendation for what to pick up next. Do not duplicate that logic here; `/focus`
is also invokable standalone at any other time, so it stays in one place.

---

**Usage:** `/archive`
