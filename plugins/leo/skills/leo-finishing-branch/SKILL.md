---
name: leo-finishing-branch
description: Use when implementation is done and checks pass, to wrap up the branch: merge, open a PR, keep or discard. A PR needs a passing leo-gauntlet report.
---

# Leo Finishing Branch

**Adapted from:** Superpowers `finishing-a-development-branch` (MIT, https://github.com/obra/superpowers).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Verify, detect the environment, present the options, confirm, execute, clean up.

**Every push, merge or PR asks the user first.** Picking a menu option selects it; it is not the yes. State exactly what will run (commands, remote, branch, target) and wait for an explicit yes. A later push to the same branch asks again.

## Step 1: Verify

Run the `leo-gauntlet` skill's `scripts/gate-check`. A passing report for the current tree hash is the proof; do not rerun the checks. Without one, verify the tree with `leo-trust-but-verify`; if `test` is blank, ask the user for the command. On any failure, report the failures and stop: the menu comes after a green run.

## Step 2: Detect the environment

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
# Capture now: Step 5 changes directory before cleanup needs this.
WORKTREE_PATH=$(git rev-parse --show-toplevel)
```

| State | Menu | Cleanup |
|---|---|---|
| `GIT_DIR == GIT_COMMON` (normal repo) | 4 options | None |
| Different, named branch | 4 options | Step 6 |
| Different, detached HEAD | 2 options (no merge, no discard) | Leave in place: externally managed |

## Step 3: Base branch

Use `base-branch`. If it is blank, or the branch clearly split from another (the plan, conversation or upstream says so), ask "This branch split from <best guess>. Is that correct?" before merging: merging into the wrong base is expensive to undo.

## Step 4: Options

Present exactly this and wait; the integration decision is the user's:

```
Implementation complete. What would you like to do?

1. Merge back to <base-branch> locally
2. Push and create a Pull Request
3. Keep the branch as-is (I'll handle it later)
4. Discard this work

Which option?
```

On a detached HEAD, offer only "1. Push as new branch and create a Pull Request" and "2. Keep as-is".

## Step 5: Execute

Once the user picks, do the follow-through (merge, cleanup, next step) in one action rather than one round trip each.

### Option 1: Merge locally

Confirm first, and say whether a passing gauntlet report exists for this tree (merge is not gated on one). Then:

```bash
MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)
cd "$MAIN_ROOT"
git checkout <base-branch>
git pull
git merge <feature-branch>
```

Run `test` on the merged result. If it fails, even if it looks flaky, stop and leave the worktree and branch in place: nothing is pushed, so the merge is recoverable. Once green, clean up (Step 6) and `git branch -d <feature-branch>`.

### Option 2: Push and create a PR

**No PR without a passing gauntlet report for this exact tree**, whatever the diff size; on a detached HEAD too.

1. `git status --porcelain` must print nothing. Otherwise list the files and ask whether to commit them: on a dirty tree the report key would not match what gets pushed.
2. `<leo-gauntlet dir>/scripts/gate-check "$(git rev-parse 'HEAD^{tree}')"` must print `gauntlet gate: pass (<tree>)`. On a clean tree, `HEAD^{tree}` is the hash the gauntlet keys its report on, so a report made before its fixes were committed still matches.
3. Otherwise run `leo-gauntlet`. It never commits, so if it edited files, show the edits, ask to commit them, and repeat from 1. A `result: fail` report, or one for another tree, never satisfies the gate; when the gauntlet cannot reach `result: pass`, report its open findings and keep the PR option closed.
4. Confirm the push, then `git push -u origin <feature-branch>` (from a detached HEAD, `git push origin HEAD:refs/heads/<new-branch>`). Report the push only after the forge confirms it (`git ls-remote origin <branch>` shows your HEAD); a rejected push means the remote moved, so investigate, and force-push only on the user's explicit request.
5. Before creating the PR, check whether one is already open for the branch (`gh pr list --head <branch>` or the forge's equivalent); after a timeout or rerun, reuse it instead of opening a second, and replace its description so the verdict and `Verified:` line match the pushed tree. Create it against `<base-branch>` with the forge's tooling, following the repo's PR template, ready for review rather than draft. The description is written per `leo-writing` and passes its `scripts/prose-lint`; it carries the gauntlet verdict and per-stage status, and the line `Verified: gauntlet <tree> PROVEN`, or `Verified: none` without a passing report, since reports are git-ignored and reviewers cannot see them. Link the issue when `tracker` is set and the branch or plan names an id matching `id-pattern`. Report the URL.

Keep the worktree: the user iterates on PR feedback there.

### Option 3: Keep as-is

Report "Keeping branch <name>. Worktree preserved at <path>."

### Option 4: Discard

Confirm first:

```
This will permanently delete:
- Branch <name>
- All commits: <commit-list>
- Worktree at <path>

Type 'discard' to confirm.
```

Only that exact word confirms; "yes" or "go ahead" does not. Then `cd` to the main root as in Option 1, clean up (Step 6), and `git branch -D <feature-branch>`.

## Step 6: Clean up the workspace

Only for Option 1 and a confirmed discard, from the main root (removal must run outside the worktree), with the Step 2 values.

- Normal repo: nothing to do.
- `WORKTREE_PATH` under `worktree-dir` (default `.worktrees/`): `leo-worktrees` made it, so remove it: `git worktree remove "$WORKTREE_PATH"`, then `git worktree prune`.
- Removal refused for modified or untracked files: those files exist nowhere else, so never `--force` on your own. Show `git -C "$WORKTREE_PATH" status --porcelain -uall` and ask: commit them to the branch, move them into the main repo root, or delete them (unrecoverable). Carry out the choice, then remove the worktree.
- Anywhere else, the host owns the workspace: leave it, even if it looks stale, or use the platform's workspace-exit tool.
