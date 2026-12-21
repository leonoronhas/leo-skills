---
name: leo-untangle-codebase
description: Whole-codebase refactor: lists hidden links, needless pieces and special cases, fixes them until review finds nothing. For /leo-untangle-codebase.
disable-model-invocation: true
argument-hint: "[list] [optional area or concern to focus on]"
---

# Untangle Codebase

**Adapted from:** caldoai `untangle-codebase` (MIT, https://github.com/caldoai/skills).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Refactor this codebase thoroughly and finish the job. If the user named an area or concern, start there, but follow the links wherever they lead.

**Listing only.** With `list` as the first argument, run step 2 alone: read-only, no changes, no commits. Give it the kept-on-purpose list from the last run, so settled items are not raised again.

Use the `leo-codebase-design` vocabulary (module, interface, depth, seam, adapter, leverage, locality) when you name a problem or a fix.

**Subagent model:** see `leo-setup` (Subagent model).

## 0. Set up

- Work on a branch off `base-branch`, in a worktree through `leo-worktrees` when the tree is not clean.
- Record a baseline: run `test`, `typecheck`, `lint`, and `build` from `.agents/leo.md`, and save the results. Every later run is compared against it. A check that was red before you started is yours to explain, not to hide.
- Before the first edit of each fix, record what the code does with an oracle: a harness that captures the responses, rendered output, queries, or messages sent for the paths the fix touches. Keep the harness source, its reference output and the exact command to run it somewhere that outlives the session (a tracked folder or the plans path, not a temp folder), because a lost harness cannot be re-run.
- Open the decision log at `<plans>/untangle-<YYYY-MM-DD>.md`, where `<plans>` is the `plans` path. Every list and fix below goes there, so the work survives compaction. Keep a **kept on purpose** list in it: each thing you deliberately did not change, with the reason. Hand it to every later reviewer and subagent.

## 1. Ask

Besides untangling the codebase, you may do two other things:

| Addition | What it does |
| --- | --- |
| **Comments** | Remove comments that only restate the code. |
| **Tests** | Remove tests that wouldn't catch a real bug, and fix the ones that fail without one. |

List both, with these exact descriptions, and ask which to do. Then do only those.

## 2. List every problem

Change nothing yet. First run this skill's `scripts/outcomes <base-branch>` and put its numbers at the top of the list, beside the last run's: how often landed work was reverted, or fixed within a week.

Go through the codebase asking one thing: **should these pieces change together?** Write down every place the code gets the answer wrong, in the form of the [decision log example](DECISION-LOG-EXAMPLE.md), each with `file:line`.

Read [problem-kinds.md](problem-kinds.md) for the three ways to get it wrong (hidden links, needless links, surplus), the special cases to write down too, and tips for working through a large codebase.

## 3. Redesign from first principles

Work out the fixes as if the system had known today's requirements from the start. Look for the one fix behind several problems, which often looks nothing like them; do not fix special cases one by one. Test every fix, even one that looks better in the code, against one rule: pieces that change together end up together, pieces that don't aren't tied, and everything depends on what changes less.

Write each fix above the problems it solves, as in [DECISION-LOG-EXAMPLE.md](DECISION-LOG-EXAMPLE.md).

A fix that touches a `Risk areas` entry goes through `leo-grilling` before you start it. A fix that changes an interface other repos or services consume is a judgment call: write it in the log with your recommendation and ask before doing it.

## 4. Fix everything on the list

Before moving code whose behavior no test pins, add characterization tests through `leo-tdd`. Then make one fix per commit, deletions in an earlier commit than additions, with `test` and `typecheck` green at every commit. Tick each fix off in the log as it lands.

Remove the special cases the redesign makes unnecessary, and keep the ones the system still needs. Do not hunt for bugs separately; when a structural fix happens to fix one, note it in the log, since it is a behavior change.

If the user chose Comments or Tests, read [comments-and-tests.md](comments-and-tests.md). Do Tests last.

## 5. Check, and repeat until done

Have subagents search for special cases, hidden links, needless links, and surplus, one category each, in parallel. Findings from subagents and reviewers are claims: check each against the base commit before it goes on the list, since a finding marked certain can still be wrong. Then go back to step 3. Keep going until every item under "You're done when" holds; an error, a timeout, or a failing tool is an obstacle to work through, not a place to stop.

You're done when:

- **As few special cases are left in the system as possible.** How many remain is the best measure of how close you are.
- A typical change lands in one place.
- Every import is reasonable, and nothing imports anything more volatile than itself.
- Subagents have no issues left that are worth fixing.
- Intended behavior is the same as when you started, apart from bugs the refactor fixed and logged. Prove it with `leo-trust-but-verify` against the step 0 baseline, running its `scripts/verify --full` so the typecheck covers the same packages the baseline did, and by re-running every oracle on the final tree and comparing its output to the reference byte for byte.

Prove two outputs equal with a byte compare (`cmp`, a checksum, or the harness's own comparer), not a diff summary: some shells and wrappers summarise `diff`.

Then run `leo-gauntlet` and `leo-finishing-branch`.
