---
name: leo-executing-plans
description: Use when executing an implementation plan with independent tasks in the current session. Dispatches a fresh implementer per task, reviews each diff, and ends at leo-finishing-branch.
---

# Leo Executing Plans

**Adapted from:** Superpowers `subagent-driven-development` (MIT, https://github.com/obra/superpowers).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Execute a plan task by task. Do a small task yourself, through `leo-tdd`; dispatch a fresh implementer for a task that is a whole piece worth a fresh context (its own tests, more than a one-file edit) or that can run in parallel with others. Either way you read every diff, rerun each task's focused test, and commit. No reviewer runs per task: code review happens once, over the whole branch, in `leo-gauntlet`. A bug surfaced mid-task goes to `leo-diagnosing-bugs` before any fix.

Use it when a plan exists and its tasks are mostly independent; without a plan, use `leo-writing-plans` first. When tasks are tightly coupled, or there is no subagent tool, run the same loop yourself and read your own staged diff against the brief before each commit.

**Keep going.** Do not pause between tasks or ask "should I continue?". Decide conflicts, ambiguities, plan defects and caps yourself: the spec is the binding authority, the plan its argument. Record each decision in the ledger as `Ruling: <what>. Why: <why>. Cost if wrong: <cost>.` Stop and ask only for an irreversible or destructive operation, a security-sensitive action, a side effect outside the worktree that norms say you ask about (a merge, a push to a shared branch, a publish), or a plan so broken that every path forward is a guess.

## Setup

Work in a worktree from `leo-worktrees`; starting on `base-branch` needs the user's explicit consent.

Memory does not survive compaction, so progress lives in a ledger. Run this skill's scripts from the repo's working tree by absolute path (`bash <this skill's directory>/scripts/<name>`), not after `cd` into the skill directory, since they find the repo from the current directory; outside a git repo they refuse.

- `scripts/plan-workspace PLAN_FILE` prints this plan's git-ignored workspace (under `.agents/executing-plans/`) for the ledger, briefs and reports. Another plan's directory is not yours to read or write.
- The ledger is `<workspace>/progress.md`, first line `# Ledger — plan: <plan file path>`. If it names your plan, a task with a `Task <N>: complete` line is done; resume at the first task without one, or at the next fix round of a task mid-loop. A ledger naming another plan is not yours. After compaction, trust the ledger and `git log` over your recollection.

Read the plan once, and its spec if it names one; with no reachable spec, ledger that rulings are provisional. Create a todo per task.

**Pre-flight scan.** Before Task 1, write a table to the ledger: one row per pair of tasks that share a file or interface (what one produces, what the other consumes, what you found), and one row per task on whether its text agrees with itself (tests against code, files created against files touched). Flag contradictions with the Global Constraints and anything the plan mandates that a review would call a defect (a test that asserts nothing, a duplicated logic block). Rule on each finding beside its row. "The scan is clean" without those rows is not a scan. The table also says which tasks may run in parallel.

## Dispatch

**Subagent model:** see `leo-setup` (Subagent model).

Set the implementer's model explicitly, since an omitted model inherits yours. An implementer BLOCKED for lack of reasoning goes one tier up, never above your own. A task that needs an architecture decision is not delegated: decide it, ledger it, and put it in the brief.

**Batching.** Several small edits of the same kind (one fix or constant repeated across files) go to one implementer as one brief and are checked as one diff. One dispatch per task is for work that needs its own judgment, tests, or diff.

**Parallel tasks.** Dispatch together only tasks that, per the pre-flight table, share no file and consume no interface another produces. At most 3 implementers run at once, because each one past three adds checks and review load faster than it saves time. Each gets its own worktree and writes git commands as `git -C <absolute worktree path> ...`, never in the main checkout. You bring each finished diff into the branch, one task at a time through Handle the report.

**Waiting.** Keep doing local work while children run; when idle, wait in bounded stretches (five to ten minutes) with one status line between them, and chase any child that finished without reporting. Never poll with short timeouts.

Before dispatching, record BASE (`git rev-parse HEAD`) and the output of `git status --porcelain --ignored`. Then:

- `scripts/task-brief PLAN_FILE N` writes the task's full text to its own file and prints the path. The brief is the only source of requirements and exact values; never make an implementer read the whole plan.
- The dispatch holds: one line on where the task fits; the brief path ("read this first: your requirements, values verbatim"); the files it owns; interfaces and decisions from earlier tasks; your resolution of any ambiguity; any parked finding in the area; and the report path (`task-N-report.md` beside the brief). No prior-task summaries.
- The template, [implementer-prompt.md](implementer-prompt.md), carries the rest: test-first with RED and GREEN evidence, no edits under `.agents/` but the report, no git, no nested agents, and no check above the brief. The implementer writes the full report to the file and returns status, files, a one-line test summary and concerns.
- Record the implementer's identity; fix rounds resume it.

Hand artifacts over as files: everything pasted into a dispatch or printed back stays in your context.

## Handle the report

**DONE.** A behavior change with no RED (a failing run before the code) is not done: send it back to redo test-first. Then:

1. Compare `git status --porcelain --ignored` with your copy: only the owned files and the report may change. Anything else, including an ignored file under `.agents/`, is an ownership violation; send it back. Plain `git status` misses ignored control files.
2. `git add -A -- <owned files>`, read `git diff --cached` against the brief.
3. Rerun the task's focused tests yourself (`test` narrowed to them): the only run that is not the implementer's.
4. Commit only those files, then check `git status --porcelain` in case a hook reformatted.

**DONE_WITH_CONCERNS:** resolve concerns about correctness or scope before your check; note observations and go on. **NEEDS_CONTEXT:** answer and re-dispatch. **BLOCKED:** more context on the same model, one tier up for reasoning, a split for size, or a ruling for a wrong plan. Never retry the same model unchanged.

## Check the task

Nothing else reviews a task before the gauntlet, and the implementer's self-review does not count. Check: every requirement in the brief has code in the diff and a test using the brief's exact values; the RED failed for the reason the brief expects and your rerun passes; the diff touches only owned files and adds nothing unasked. Bugs, standards and security are the gauntlet's, once for the branch.

## Fix loop

A missing requirement, a failing focused test, a RED that fails for the wrong reason, or a scope violation enters the loop. Minor observations do not: ledger them as `Task <N>: minor (deferred): <one-liner>`. A finding that conflicts with the plan text gets a ruling first.

A round resumes the implementer with the open findings verbatim (or a fresh one with the brief, report path and findings, if the runtime cannot resume). It fixes, reruns the covering tests (a behavior fix gets its own RED then GREEN), and appends to the report. You read the fix diff, rerun the focused test, commit, and ledger `Task <N>: fix round <R>/3 (<X> addressed, <Y> open: <one-liners>; commits <a7>..<b7>)`. A dispatched task's findings go back to its implementer; a task you did yourself, you fix through `leo-tdd`.

At most 3 rounds, since a fourth attempt at the same approach mostly burns tokens. Then rethink once: split the task or change the approach as a ruling, with a fresh implementer and three new rounds. If that stalls, adjudicate each open finding: park one that is not real, contestable, or real with nothing downstream (`Task <N>: parked: <finding>. Ruling: <why>.`); for one a later task builds on, rule on the smallest unblocking change and carry it into the next dispatch, or stop if every path is a guess. Adjudicate only at the cap, and never discard a finding silently.

## Complete the task

Ledger `Task <N>: complete (commits <base7>..<head7>, checked)`, or `..., <K> parked)` after the breaker, and mark the todo. Do not move on while a finding is neither fixed nor parked.

## After the last task

1. **Triage** deferred minors and parked findings: any that affects correctness goes out as one fix dispatch with the full list.
2. **Cross-task pass.** After parallel tasks land, one read-only pass over the merged tree for what two tasks each wrote: duplicate helpers, constants, types, checks. Fix every finding before finishing.
3. **Format** the final tree with `format` when `formatting-owner` is `command`.
4. **Verify** with `leo-trust-but-verify`'s scoped run; a failure goes back as one fix dispatch with the whole list, then verify again.
5. **Rulings.** Collect every `Ruling:` line from the ledger, in order with its cost if wrong, into your final message under "Rulings I made". It is the only place those decisions reach the user.
6. **Clean up** this plan's workspace (`rm -rf <workspace>`); leave sibling directories alone.
7. **Finish** with `leo-finishing-branch`; its gauntlet is the code review for the whole plan, and its findings go out as one fix wave.
