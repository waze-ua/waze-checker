---
model: sonnet
---

# AUTOPILOT — Autonomous Backlog Runner

Drives one or more `memory-bank/backlog.md` items through the full `/van → /plan → /creative → /build →
/reflect → /archive` lifecycle **without stopping to ask the user anything**, using the Autonomous
Decision Rule below in place of every "ask the user" instruction those commands normally contain. Built
so the user can point it at a slice of the backlog and let it run unattended — including overnight, via
`/loop` or `/schedule`.

**Use this when:** the user wants a batch of backlog items (Tech Debt, Feature Ideas, or an explicit ID
list) worked through end-to-end with no supervision.

**Not for:** a single task the user wants to watch/steer (use `/van` normally) — Autopilot's whole point
is *not* asking questions, so anything genuinely worth a live back-and-forth belongs outside it.

---

## Usage

```
/autopilot <scope>
```

`<scope>` is free text — parse it, don't pattern-match it rigidly:

```
/autopilot scanner and map bugs
/autopilot TD-107 TD-111 TD-147
/autopilot server tech debt, max 3 items
/autopilot all open tech debt
```

---

## Step 0: Parse Scope

From `<scope>`, work out:
- **Module/keyword filter** (e.g. "scanner", "map", "server", "analysis") vs. an **explicit ID list** vs. **"all"**.
- **Item kind**: default to Tech Debt only ("bugs"/"tech debt" wording); include Feature Ideas too only
  if the scope text clearly asks for them ("tasks and features", "everything").
- **Item cap**, if the user gave one ("max 3", "just a couple").

If the scope is too vague to build any queue at all (e.g. empty, or matches nothing after Step 1) — that
*is* something to surface to the user, not silently guess at: report it and stop. This is the one
legitimate exception to "never ask" — there's no task yet to apply the Decision Rule to.

---

## Step 1: Build the Work Queue

Read `memory-bank/backlog.md`'s `## Tech Debt` (and `## Feature Ideas` if in scope per Step 0). For each
open item (not already `✅ Done`/`## Closed`, not `🔧 In progress`, not already tagged
`⏸ Needs your decision` from a prior Autopilot run — see Step 6), judge whether it belongs to the
requested scope: by explicit ID, by module keyword, by file path mentioned in the item text, or by
obvious subject matter. This is a one-time judgment call at the *start* of the run — not something to
re-litigate per item.

Order the queue by ID ascending (oldest first) within Tech Debt, then Feature Ideas — **except**: if a
cluster of items shares a `_Discovered: manual testing · <date>_` tag (the user personally dictated them
during a test pass), and the scope text plausibly refers to that same session ("bugs I dictated," "bugs I
found," a module name matching what was tested, or simply no more specific anchor), put that whole cluster
**first**, ID-ascending within itself, ahead of older ID-lower items from unrelated sessions. Rationale: a
user asking to "work through the bugs" almost always means the ones they just personally reported, not
whichever Tech Debt item happens to have the lowest ID — strict ID order silently buries a fresh, explicit
bug list behind old architectural notes and general infra debt with no relation to what was asked. Apply
the item cap (if one was given) after this reordering, not before.

If the queue is empty — report that plainly (module/keyword name, "nothing open matches") and stop. Do
not invent a task.

---

## Step 2: The Autonomous Decision Rule

**Auto mode — the rule that makes a run unattended — is now the standing default in every skill this
pipeline calls** (`/van`, `/plan`, `/creative`, `/build`, `/reflect`, `/archive`, and anything they invoke),
not something Autopilot switches on specially. See `/van`'s "Auto Mode" section for the full rule (pick a
recommended default and record it as an `### Assumptions` entry; back out cleanly via the Skip Procedure
below when no default exists) and its Standing Guardrails (no bulk live scans against the Waze API — test
against fixtures/recorded responses; no destructive git; no editing applied TypeORM migrations or wiping
Postgres data; live-DB verification is best-effort with a revert path).

**What Autopilot alone still adds, on top of that standing default:**
- Step 0/1 below: building and prioritizing the work queue from `backlog.md` — a bare `/van TD-107` has no
  queue to build.
- Continuing to the **next queued item** after a skip, instead of just stopping. A standalone `/van`/`/plan`/
  `/creative` invocation that hits rule 2 (no recommended default) ends the invocation there, per its own
  Auto Mode section — Autopilot's whole point is that one undecidable item doesn't stop the *whole batch*,
  so it applies the same Skip Procedure (Step 3 below) and moves on.

---

## Step 3: Skip Procedure

When Step 2 lands on "skip," do this before moving to the next item — leave nothing half-done:

1. Stop making further changes to this item immediately.
2. `git status` / `git diff` — identify exactly which files this item touched since its `/van` started.
3. Revert only those files (`git restore <file>` for tracked modifications; delete only files this item
   itself created). Never a blanket `git reset --hard` / `git clean -f` — those can destroy unrelated
   work sitting in the tree.
4. Reset `memory-bank/tasks.md`'s Active Task section back to `*(none — use /van to start the next
   task)*` and `activeContext.md` back to its ready-state — as if `/van` was never run for this item. Do
   **not** create reflection/archive docs for a skipped item.
5. Update the item's entry in `memory-bank/backlog.md` in place: prepend `⏸ **Needs your decision**` and
   append a short, concrete write-up of exactly what's undecided and the candidate options — written the
   way an `AskUserQuestion` prompt would have been framed, so the user can resolve it in one read later via
   `/van TD-NNN`. This is the "store it in memory" the item needs — `backlog.md` is what `/van` and
   `/focus` already read, so this is sufficient; don't also duplicate it into the separate auto-memory
   system unless a *pattern* across several skipped items is itself worth remembering (see Step 7).
6. Note it in this run's report (Step 7) as skipped, with the one-line reason.
7. Continue to the next item.

---

## Step 4: Per-Item Pipeline

Each `Skill(...)` call below loads that command's own frontmatter model (`van`/`build`=sonnet,
`plan`/`creative`=opus, `reflect`/`archive`=haiku) for its portion of the work — Autopilot's own
`model: sonnet` only covers its own orchestration (Steps 0/1/3/6/7); it doesn't need to re-specify a
model per phase, and shouldn't override what each phase already picked for itself.

For each item in the queue, in order:

1. `Skill({ skill: "van", args: "<item ID or description>" })` — full fidelity, exactly as a manual
   invocation. Apply the Decision Rule (Step 2) at every choice point.
2. Route per VAN's own complexity table:
   - Level 1 → `Skill({ skill: "build" })` directly.
   - Level 2 → `Skill({ skill: "plan" })` → `Skill({ skill: "build" })`.
   - Level 3 → `Skill({ skill: "plan" })` → `Skill({ skill: "creative" })`
     → `Skill({ skill: "build" })`.
   - Level 4 → skip via Step 3 (Level 4's cross-cutting scope isn't a good unattended-run fit — treat
     "needs `/plan` → `/creative` → `/build` → `/reflect` → `/archive` as a genuinely multi-day System
     change" the same as a judgment call and skip it, noting why).
3. `Skill({ skill: "reflect" })`.
4. `Skill({ skill: "archive" })` — this already commits locally per its own Step 6. **Never push** —
   Autopilot commits stay local, same as every other command in this project.
5. Continue to the next queued item.

Each item must fully reach `/archive` (or be cleanly skipped per Step 3) before starting the next one —
never leave two items' changes interleaved in the working tree at once.

---

## Step 5: Opportunistic Adjacent Tech Debt

If, while working an item (most often during `/build` or its browser verification), a small, clearly-
scoped, low-risk tech-debt item turns up — either newly discovered or already sitting in `backlog.md` for
the same file/module:

- **Trivial and in the same file already being touched** (one-line fix, no design decision) — fold it
  into the current item's change (documented in the same commit/changelog line, not a separate archive
  entry).
- **Substantial enough to deserve its own archived record, but clearly adjacent** (same module or
  component tree, context still warm) — finish and archive the current item first, then insert it as the
  *next* item in the queue (ahead of the originally-scoped remainder) rather than appending it at the end.
  Resume the original scope order once it's done.
- Never let an opportunistic pickup *replace* something already in the requested scope — it's additive,
  prioritized by proximity, not a substitute.

---

## Step 6: Stop Conditions & Composing with `/loop` / `/schedule`

**First, check how this invocation arrived — it changes how much of the queue to process:**

- **Invoked directly by the user** (they typed `/autopilot <scope>` themselves, no `/loop` wrapper) —
  this is a single bounded invocation: work through Step 4's queue loop until one of the stop conditions
  below fires, then report per Step 7. That's the whole command.
- **Invoked as the prompt inside a `/loop`** (the triggering input was `/loop /autopilot <scope>`, or a
  `ScheduleWakeup`/cron firing whose `prompt` was that) — **process exactly one queue item per
  invocation** (van→archive, or a clean Step 3 skip), then stop and report per Step 7 immediately,
  regardless of how much queue remains. Do not loop through Step 4 multiple times in this case — `/loop`'s
  own dynamic self-pacing is what brings you back for the next one; re-implementing that inside Autopilot
  would fight it, not help it. When you stop this way, the Step 7 report is what `/loop` reads to decide
  whether to schedule another wakeup with the same `/loop /autopilot <scope>` prompt — if the queue still
  has items, say so plainly so `/loop` continues; if the queue is now empty, say that too so `/loop` stops
  instead of firing again for nothing (and, if you can tell you're executing under `/loop`'s own dynamic
  mode right now, call `ScheduleWakeup({ stop: true })` yourself rather than leaving it to guess).

Within whichever of those two modes applies, stop the *current item* / *current invocation* when any of:
- The queue (including any opportunistic insertions) is exhausted.
- The item cap from Step 0 is reached (bounded-invocation mode only — a `/loop`-driven run has no cap
  beyond "one item").
- Something goes wrong that isn't a normal "skip" case — tests won't pass after reasonable troubleshooting,
  a command errors out unexpectedly, the repo is in an unexpected state (uncommitted changes present
  *before* this run started, suggesting someone else's in-progress work) → stop the whole run, do not
  guess your way through it, report exactly where and why.
- Not enough of the turn/context budget remains to safely finish another full item — better to end
  cleanly between items than leave one half-done. (Under `/loop`, this is moot — one item per invocation
  is already the rule.)

**For genuinely unattended, multi-hour/overnight operation:**
- `/loop /autopilot <scope>` — see above; each firing does one item, `/loop` paces the rest.
- `/schedule` — for a genuinely one-time "start tonight" run, schedule `/autopilot <scope>` (or
  `/loop /autopilot <scope>` for a recurring sweep) as a cloud routine instead of relying on this session
  staying open.

Autopilot itself doesn't pick between these — recommend one when reporting (Step 7) but let the user
choose how they actually want it triggered.

---

## Step 7: Run Report

At the end of every invocation (queue exhausted, cap reached, or a stop condition hit), report:

```
AUTOPILOT — <scope>

Done (N):
  ✅ TD-107 — <one-line summary>  → archive/archive-<id>.md
  ✅ TD-111 — <one-line summary>  → archive/archive-<id>.md

Skipped, needs a decision (M):
  ⏸ TD-124 — <one-line: what's undecided>  → backlog.md, marked

Opportunistically picked up along the way (K):
  ✅ TD-XXX — <one-line, found while working on TD-107>

Stopped: [queue empty | cap reached | stop reason]

Continue: `/autopilot <scope>` (same scope — the queue recomputes itself), or wrap in `/loop`/`/schedule`
for a fully autonomous run.
```

If patterns emerge across *multiple* skipped items in one run (e.g. three items all blocked on the same
unresolved product question), call that out explicitly in the report rather than leaving the user to
notice it themselves across three separate backlog entries.

---

**Usage:** `/autopilot <scope>`
