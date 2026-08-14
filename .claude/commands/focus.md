---
model: sonnet
---

# FOCUS — What's Current, What's Next

You are answering one question: **what is currently in focus, and what should be picked up next.** Read-only — do not modify `memory-bank/` or any code. Called standalone by the user any time, and automatically as the final step of `/archive`.

## Step 1: Active task (highest priority)

Read `memory-bank/tasks.md`'s **Active Task** section.

If it shows a real task (not `*(none — use /van to start the next task)*`) — that task **is** the current focus. Output just this and **stop** — do not check the module queue or general backlog, the user is already mid-task:

```
IN FOCUS: `[task-id]` — Level [N], status: [Status]

Next step: `/[plan|creative|build|reflect|archive]`
```

Map `Status` → next command the same way each skill's own "State Next Step" does (`VAN complete` → `/plan`, `PLAN complete` → `/build` or `/creative` if creative phases were flagged, `BUILD complete` → `/reflect`, `REFLECT complete` → `/archive`).

## Step 2: Module queue (if no active task)

Read `memory-bank/backlog.md`. Look for **named phased/priority-queue sections** — headers like `## <Module> — phased queue` or `## <Module> — priority queue` (e.g. "Scanner module — phased queue", "Map — priority queue"). These are different from the generic `## Tech Debt` / `## Feature Ideas` sections: they track a numbered sequence (`SC-01`…`SC-17`, `MP-01`…) the user explicitly asked to work through **in order**.

For each such section, scan its items top to bottom and find the first one that is still open.

**Checking whether an item is done — the backlog line alone is not reliable.** Some queue entries never get their `✅ Done` marker filled in even after the task is archived (the summary line was written once at planning time and nothing requires it to be updated later) — an item can be genuinely finished while its backlog.md line still reads as a bare, markerless description. Check BOTH signals, and treat the item as done if **either** fires:
1. **Inline marker** — anywhere in the item's block (from its `- **ID** — ...` line to the next `- **`-prefixed line or the section boundary — the marker is often several lines in, not on the first line, e.g. a multi-part item like "SC-02 — ... **Split — ✅ both parts done**"), there is `✅ Done` / `✅ Closed` / a similar checkmark completion note.
2. **`memory-bank/tasks.md`'s Recently Completed table** — grep it for the item's ID (e.g. `SC-09`, `MP-02`) appearing in a row's task-id or parenthetical description. This table is the more authoritative source (every archived task gets a row, per `/archive`'s own Step 5) — trust it over a stale backlog line.

Only conclude an item is genuinely open when neither signal fires.

- **One section has an open item** — that module is the current focus:
  ```
  IN FOCUS: [Module name] — [X/Y] done

  Next in line: `[ID]` — [one-line description from the backlog entry; if the backlog
  line is terse, check memory-bank/[name]-module-roadmap.md §8 (or equivalent) for the fuller
  description before writing this]

  Pick it up — `/van [ID]`
  ```
- **Multiple sections have open items** — show each (name + progress + next ID), then recommend ONE using the same weighing rubric as Step 3, with one sentence of reasoning.
- **Every named section is fully done, or none exist** — fall through to Step 3.

## Step 3: General backlog (if no active task, no open module queue)

Read `## Tech Debt` / `## Feature Ideas` in `memory-bank/backlog.md`. Count open items (exclude anything already under `## Closed`).

**Scale the listing to size:**
- **≤ ~15 open items total** — list every one, ID + one-line description, grouped `Tech Debt (N):` / `Feature Ideas (N):`.
- **> ~15 open items** — do not paste the full historical list. Show total counts, then only the **5-8 most recently added** per category (highest IDs — freshest, most likely still relevant), and point to the file for the rest.

**Recommend ONE item.** Weigh:
1. Items causing a visible bug or blocking other work, over cosmetic/deferred polish.
2. Items adjacent to whatever was worked on most recently (check `memory-bank/progress.md`'s top entry) — context is warm, cheap to start — over unrelated ones, when impact is comparable.
3. Low-effort/high-clarity items over ones needing fresh investigation, when impact is comparable.

State the pick in **one sentence** — not a comparison of every candidate. Frame it as a suggestion, not a decision already made.

```
BACKLOG ([N] Tech Debt · [M] Feature Ideas)

Recent:
  TD-XXX  [description]
  TD-XXX  ...
  FI-XXX  ...

(full list — memory-bank/backlog.md)

Recommendation: TD-XXX — [one-sentence reasoning]

Pick it up — `/van TD-XXX`, choose another from the list, or start something new.
```

If the backlog is entirely empty (no Tech Debt, no Feature Ideas, no open module queue): "The backlog is empty. Use `/van` to start something new."

## Notes

- This is the **only unprompted place** the backlog gets dumped (same rule as `/archive` used to state directly — now it delegates here). When the user later asks "what's left" / "what's in the backlog" (in any language) as a normal question — answer directly from `memory-bank/backlog.md`, full list, no size trimming; that's a different, explicit ask.
- Never write to `memory-bank/` files from this skill — it only reads and reports. Harvesting/updating the backlog is `/archive`'s job.

---

**Usage:** `/focus`
