---
name: leo-worktrees
description: Use when starting feature work that needs isolation, or before executing a plan: makes sure an isolated workspace exists, native or via git worktree.
---

# Worktrees

**Adapted from:** Superpowers `using-git-worktrees` (MIT, https://github.com/obra/superpowers).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Work happens in an isolated workspace. Detect existing isolation first, then use native worktree tools, then fall back to git. Do not fight the harness.

## Step 0: Detect existing isolation

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
BRANCH=$(git branch --show-current)
```

`GIT_DIR != GIT_COMMON` is also true inside a submodule, so first check that `git rev-parse --show-superproject-working-tree` prints nothing. If it prints a path, you are in a submodule: treat it as a normal repo.

**`GIT_DIR != GIT_COMMON` and not a submodule:** you are already in a linked worktree. Do not create another; skip to Step 2 and report:
- On a branch: "Already in isolated workspace at `<path>` on branch `<name>`."
- Detached HEAD: "Already in isolated workspace at `<path>` (detached HEAD, externally managed). Branch creation needed at finish time."

**`GIT_DIR == GIT_COMMON` (or a submodule):** you are in a normal checkout. Honor any worktree preference the user has already declared. Otherwise ask: "Would you like me to set up an isolated worktree? It protects your current branch from changes." If the user declines, work in place and skip to Step 2.

## Step 1: Create the workspace

### 1a. Native tools (preferred)

If you have a native way to create a worktree (a tool such as `EnterWorktree` or `WorktreeCreate`, a `/worktree` command, or a `--worktree` flag), use it and skip to Step 2. Native tools handle placement, branch creation, and cleanup; `git worktree add` alongside one creates state your harness cannot see or manage.

### 1b. Git fallback

Use this only when no native tool exists.

Use the `worktree-dir` field from `.agents/leo.md` (default `.worktrees/` at the project root); an explicit user instruction beats the field.

For a project-local directory, check it is ignored before creating the worktree, so its contents are never committed:

```bash
git check-ignore -q "$WORKTREE_DIR"
```

If it is not ignored, give it a self-ignoring `.gitignore`; do not edit or commit the repo's own `.gitignore`. The file ignores itself too, so it never lands in shared history, and nothing under `.git/` is written.

```bash
mkdir -p "$WORKTREE_DIR"
printf '*\n' > "$WORKTREE_DIR/.gitignore"
```

Then create the worktree:

```bash
path="$WORKTREE_DIR/$BRANCH_NAME"

git worktree add "$path" -b "$BRANCH_NAME"
cd "$path"
```

**A denied `git worktree add` is a gate.** When a sandbox or permission rule denies it, the denial is the user's limit, not an obstacle: stop and tell the user, and ask whether to work in the current directory. Getting the same result by another route (another command, another agent, a different session) is barred.

## Step 2: Project setup

Run the `install` command from `.agents/leo.md`. If it is blank, use the setup the repo documents (its `rules-files`, README, or CI config). If nothing is documented, leave dependencies uninstalled and report it.

If `build` is set and the project needs a build before tests run, run it.

Do not run the test suite or `typecheck` here. Tests that already fail on the base branch show up in `leo-gauntlet`'s base-head comparison, which runs only the changed tests.

Report:

```
Worktree ready at <full-path>
Dependencies installed (<install command, or "none documented">)
Ready to implement <feature-name>
```
