---
model: sonnet
---

# PROMOTE — Ship the current branch through the integration branch, then main

Runs this repo's two-hop PR flow end to end, with no chat confirmation at any step — invoking `/promote`
**is** the user's standing authorization for this specific push + merge + promote sequence. During the
rewrite, **`rewrite` is the integration branch**: a feature branch lands in `rewrite` first, then a
second PR carries `rewrite` into `main` — never `main` directly from a feature branch.

## Step 0: Preconditions — stop (don't guess) if any of these fail

- `git status --short` shows uncommitted changes (other than pre-existing untracked files unrelated to
  this session's work, e.g. stray local scratch files) → stop, report what's uncommitted, do not
  auto-commit anything.
- Current branch is `main` itself → stop, there's nothing to promote from `main` onto itself.
- Current branch is `rewrite` itself → **skip Step 2's first hop** (there is no feature branch to land)
  and run only Steps 1, 3, 4, 5 — push `rewrite`, then PR `rewrite` → `main`.
- `git fetch origin` fails, or the current branch has diverged from its own remote tracking branch in a
  way that isn't a plain fast-forward push → stop, report the exact divergence, do not force-push.

If none of these fire, proceed without asking anything further — that's the whole point of this command.

## Step 1: Push the current branch

```bash
git push origin <current-branch>
```

If the push is rejected (remote has commits this branch doesn't), do **not** force-push — stop and report;
the user needs to pull/rebase themselves.

## Step 2: PR into `rewrite`

*(Skipped when the current branch is `rewrite` itself — see Step 0.)*

Check for an existing open PR from the current branch:

```bash
gh pr list --head <current-branch> --base rewrite --state open --json number,url
```

- **If one exists**, reuse it — don't create a duplicate.
- **If none exists**, create it:

```bash
gh pr create --base rewrite --head <current-branch> --title "<summary of the branch's commits>" --body "$(cat <<'EOF'
## Summary
<bullet points from `git log origin/rewrite..<current-branch> --oneline`, grouped by theme if the batch is
large>

## Test plan
<whatever was actually verified this session — `cd server && npm run lint && npm test && npm run build`,
`cd web && npm run lint && npm test && npm run build`, browser walkthroughs, fail-before/pass-after checks;
be honest if nothing beyond manual review was done>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

Merge it:

```bash
gh pr merge <PR-number> --merge --delete-branch=false
```

Use `--merge` (a real merge commit, "Merge pull request #N from ..."), matching the repo's existing
history — not squash, not rebase. Do **not** delete the source branch afterward; the user may still be
working on it.

If the merge fails (conflicts, required review, branch protection) — stop, report the exact reason, do not
try to route around it (no `--admin` override, no force anything) unless the user explicitly says to.

## Step 3: Sync local `rewrite`

```bash
git fetch origin
git log origin/main..origin/rewrite --oneline
```

If this is empty, `rewrite` has nothing new to offer `main` (rare, but possible if `main` was already
caught up some other way) — report that and stop; there's no second-hop PR to open.

## Step 4: PR from `rewrite` into `main`

Same pattern as Step 2, base `main`, head `rewrite`:

```bash
gh pr list --head rewrite --base main --state open --json number,url
```

Reuse an existing one if present; otherwise create it (title/body summarizing what's newly in `rewrite`
since `main`'s last promotion — `git log origin/main..origin/rewrite --oneline`), then:

```bash
gh pr merge <PR-number> --merge --delete-branch=false
```

Same stop-on-failure rule as Step 2 — never force it.

## Step 5: Report

State plainly, in one short block:
- The `rewrite` PR URL/number and whether it was newly created or reused, and that it merged (or that the
  hop was skipped because the run started on `rewrite`).
- The `main` PR URL/number and whether it was newly created or reused, and that it merged.
- Final `git log --oneline -1 origin/main` so the user can see exactly what landed.

If any step stopped early (Step 0's preconditions, a rejected push, a failed merge), report exactly which
step and why — don't silently skip ahead.

---

**Usage:** `/promote` — run from the branch you want shipped through `rewrite` and then `main`.
