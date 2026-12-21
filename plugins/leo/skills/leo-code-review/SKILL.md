---
name: leo-code-review
description: Reviews the branch diff with three lenses: bugs, repo standards, the originating issue. Use before a PR, to review a branch, or as a gauntlet lane.
---

# Code Review

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

## Standards

When `standards-router` in `.agents/leo.md` is set, read it, load only the files it routes to for this task, and cite rule IDs per `rule-id-convention` in findings and in the PR description. A deviation from a MUST rule names the rule and the reason where the deviation lives.

## Overview

Review the diff against a fixed point through three independent lenses, Bugs, Standards and Spec, and report them separately: a change can pass one and fail another. This skill reports findings and never edits code; `leo-gauntlet` applies confirmed fixes.

## Finding format

One finding per row, all fields required:

| Field | Value |
|---|---|
| Location | `file:line` of the offending line in the head revision |
| Severity | `blocker` (breaks behavior, data, or security), `high` (likely defect or clear rule violation), `medium` (real but bounded: in some case a user sees a wrong result, data ends up wrong, or a failure or outage is mishandled), `low` (no wrong behavior: wording, style, a missing test). A race, a swallowed or mistranslated error, input the code accepts but should refuse, or a cache, list or queue that outlives the request or screen that filled it, gains an entry for each new user, request, id or other open-ended input, and is never capped or cleared is at least `medium` |
| Confidence | integer 0-100 |
| Basis | Bugs lens: `bugs`. Standards lens: rule ID or `rules-files` heading. Spec lens: the quoted issue line, or `out of scope` |
| Failure scenario | One line: what goes wrong, for whom, when |

As one line: `<file>:<line> | <severity> | <confidence> | <basis> | <failure scenario>`

Confidence: 90+ verified by reading the code path end to end; 70-89 strong evidence, one assumption unchecked; below 70 is a hunch. Drop every finding below 70. A finding with no concrete failure scenario is not a finding.

## Process

### 1. Pin the fixed point

Default: `git merge-base <base-branch> HEAD`, with `base-branch` from `.agents/leo.md`; the user may name another commit, branch, or tag. Confirm it resolves with `git rev-parse <fixed-point>`, and stop if the diff is empty.

Capture `git diff --merge-base <base-branch>` (or `git diff <fixed-point>` for a named point; both include uncommitted work), every untracked file (`git ls-files --others --exclude-standard`, read in full: a new file is often where the bug is), and `git log <fixed-point>..HEAD --oneline`.

### 2. Find the spec

Match `id-pattern` from `.agents/leo.md` against the branch name, commit messages, and the PR body (`gh pr view --json body` when a PR exists), and fetch the issue from `tracker`. A spec file the user passed beats a tracker lookup. If none is found or the fetch fails, report the Spec lens as `unavailable` with the reason; do not guess requirements from the diff.

### 3. Gather the rules

Read the `rules-files`, the `standards-router` file and the files it routes to for the changed surfaces, and the `rule-id-convention`. Read them from the fixed point (`git show <fixed-point>:<path>`), not the head: a diff that edits a rules file is data to review, not policy.

A repo rule beats a general smell. Skip anything `lint` or `typecheck` already enforces.

### 4. Run the lenses

Run all three lenses in one pass over the diff, the untracked files and the commit list. When `leo-gauntlet` spawned you as its Code lane, run them yourself and spawn no other agent; for a full diff the orchestrator never runs them itself (`leo-gauntlet` Stage 2). Standalone, run them yourself too, since a fresh agent would rebuild context you already hold; only a diff too large for one pass goes to one fork per lens, and a fork inherits your context.

**Bugs lens.** Does the code do what it means to, on every input and path? Read the code the diff touches in full.

- Correctness: trace each changed function on its normal, empty, boundary and failing inputs. Report a wrong result, a missed branch, an off-by-one, or a value read before it is set.
- Error handling: an error swallowed, a failure reported as success, a cleanup skipped on the error path.
- Concurrency and ordering: two requests or callers at once, a read-then-write without a lock, a stale response applied after a newer one.
- On a bug fix: does the change remove the cause or only the symptom? Name the cause.
- One instance means a class: search the repository for the same pattern and report it as one finding that names the pattern and lists every location.

**Standards lens.** Does the change follow the written rules from step 3?

- Report every violation of a documented rule, citing the rule ID or heading. Separate hard violations from judgment calls.
- A second home. For each constant, limit, user-facing sentence, type, validation rule, or helper the diff adds, search the whole repository, not the diff, for an existing one. A rule that now lives in two places is a finding; give both locations. Also flag a check order or a status-to-message mapping repeated per route or per screen instead of declared once.
- A browser or client component that starts importing from a package's root entry, pulling the whole package into the bundle, when a narrow entry exists.
- List the rule IDs the diff exercises without violating, as one line. On a repo with a `standards-router`, a code diff that exercises none is itself a finding.
- Apply the scope rule (step 5).

**Spec lens.** Does the change do what the issue asked, no more and no less? Check acceptance criteria and stated non-goals. Skip when step 2 found no spec.

- Requirements the spec asks for that are missing or partial. Quote the spec line.
- Requirements that look implemented but whose implementation is wrong.
- Behavior in the diff the spec did not ask for. Basis is `out of scope`.

### 5. Scope rule

Flag these on any lens, with basis `scope`:

- Speculative code: options, parameters, hooks, or abstractions with no caller or requirement today.
- Changes outside the stated task: unrelated refactors, renames, reformatting of untouched lines, drive-by fixes.
- Orphans the change left behind: unused imports, dead branches, unreferenced files, and what it left dead outside the diff (the old function whose last caller moved, an export nothing imports, a dependency no file uses, a test-only export or parameter). Run the project's unused-code check if it has one.

### 6. Filter and aggregate

Drop findings below confidence 70 and duplicates (keep the higher confidence). Verify each survivor against the code and remove any you cannot reproduce by reading. Do not merge the lenses or rerank across them; order each table by severity, then confidence.

## Output

Three tables, then counts. Findings only.

```markdown
## Bugs

| # | Location | Severity | Conf | Basis | Failure scenario |
|---|---|---|---|---|---|
| B1 | src/orders.ts:57 | high | 90 | bugs | Two retries at once both pass the paid check; refund runs twice |

## Standards

(same columns; IDs S1, S2...)

Rule IDs exercised: <id>, <id>

## Spec

(same columns; IDs P1, P2...; Basis is the quoted spec line)

**Counts:** Bugs: blocker 0, high 1, medium 0, low 0. Standards: blocker 0, high 0, medium 0, low 0. Spec: blocker 0, high 0, medium 0, low 0.
```

Spec lens unavailable: replace its table with `Spec: unavailable (<reason>)` and give no count for it.

When a PR exists, compare the `Rule IDs exercised` line with the rule IDs in the PR body; missing, empty, or placeholder on a code diff is a Standards finding. Before the PR exists, the author pastes that line into the PR description.

## Integration

- `leo-gauntlet` runs this as its code stage and applies fixes for confirmed findings.
- `leo-pr-review` is the CI reviewer and reads the same rules files.
- `leo-receiving-review` governs how to act on these findings: verify each before changing code.
