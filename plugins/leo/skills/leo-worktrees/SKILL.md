---
name: leo-worktrees
description: Use when starting feature work that needs isolation from current workspace or before executing implementation plans - ensures an isolated workspace exists via native tools or git worktree fallback
---

# Worktrees

**Adapted from:** Superpowers `using-git-worktrees` (MIT, https://github.com/obra/superpowers).

## Before you start

Read `.agents/leo.md` first. If it does not exist, run `leo-setup`, then continue.

## Overview

Ensure work happens in an isolated workspace. Prefer your platform's native worktree tools. Fall back to manual git worktrees only when no native tool is available.

**Core principle:** Detect existing isolation first. Then use native tools. Then fall back to git. Never fight the harness.

**Announce at start:** "I'm using the leo-worktrees skill to set up an isolated workspace."

## Step 0: Detect Existing Isolation

**Before creating anything, check if you are already in an isolated workspace.**

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
BRANCH=$(git branch --show-current)
```

**Submodule guard:** `GIT_DIR != GIT_COMMON` is also true inside git submodules. Before concluding "already in a worktree," verify you are not in a submodule:

```bash
# If this returns a path, you're in a submodule, not a worktree - treat as normal repo
git rev-parse --show-superproject-working-tree 2>/dev/null
```

**If `GIT_DIR != GIT_COMMON` (and not a submodule):** You are already in a linked worktree. Skip to Step 2 (Project Setup). Do NOT create another worktree.

Report with branch state:
- On a branch: "Already in isolated workspace at `<path>` on branch `<name>`."
- Detached HEAD: "Already in isolated workspace at `<path>` (detached HEAD, externally managed). Branch creation needed at finish time."

**If `GIT_DIR == GIT_COMMON` (or in a submodule):** You are in a normal repo checkout.

Has the user already indicated their worktree preference in your instructions? If not, ask for consent before creating a worktree:

> "Would you like me to set up an isolated worktree? It protects your current branch from changes."

Honor any existing declared preference without asking. Under `leo-mode`, the mode itself is the consent: create the worktree without asking. If the user declines consent, work in place and skip to Step 2.

## Step 1: Create Isolated Workspace

**You have two mechanisms. Try them in this order.**

### 1a. Native Worktree Tools (preferred)

The user has asked for an isolated workspace (Step 0 consent). Do you already have a way to create a worktree? It might be a tool with a name like `EnterWorktree`, `WorktreeCreate`, a `/worktree` command, or a `--worktree` flag. If you do, use it and skip to Step 2.

Native tools handle directory placement, branch creation, and cleanup automatically. Using `git worktree add` when you have a native tool creates phantom state your harness can't see or manage.

Only proceed to Step 1b if you have no native worktree tool available.

### 1b. Git Worktree Fallback

**Only use this if Step 1a does not apply** - you have no native worktree tool available. Create a worktree manually using git.

#### Directory Selection

Use the `worktree-dir` field from `.agents/leo.md` (default `.worktrees/` at the project root). An explicit user instruction beats the field.

#### Safety Verification (project-local directories only)

**MUST verify directory is ignored before creating worktree:**

```bash
git check-ignore -q "$WORKTREE_DIR"
```

**If NOT ignored:** give the directory a self-ignoring `.gitignore`. Do not edit or commit the repo's own `.gitignore`.

```bash
mkdir -p "$WORKTREE_DIR"
printf '*\n' > "$WORKTREE_DIR/.gitignore"
```

**Why critical:** Prevents accidentally committing worktree contents to the repository. The self-ignoring file ignores itself too, so it never lands in the shared history, and nothing under `.git/` is written.

#### Create the Worktree

```bash
# Determine path based on chosen location
path="$WORKTREE_DIR/$BRANCH_NAME"

git worktree add "$path" -b "$BRANCH_NAME"
cd "$path"
```

**A denied `git worktree add` is a gate.** When a sandbox or permission rule denies it, the denial is the user's limit, not an obstacle: stop and tell the user, and ask whether to work in the current directory. Getting the same result by another route (another command, another agent, a different session) is barred. Under `leo-mode`, write it to `gates.md`.

## Step 2: Project Setup

Run the `install` command from `.agents/leo.md`. If it is blank, use the setup the repo documents (its `rules-files`, README, or CI config). If nothing is documented, leave dependencies uninstalled and report it; under `leo-mode`, that is a gate.

If the `build` command in `.agents/leo.md` is set and the project needs a build before tests run, run it.

Do not run the test suite or `typecheck` here. Tests that already fail on the base branch show up in `leo-gauntlet`'s base-head comparison, which runs only the changed tests.

### Report

```
Worktree ready at <full-path>
Dependencies installed (<install command, or "none documented">)
Ready to implement <feature-name>
```
