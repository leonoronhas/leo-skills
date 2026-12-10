---
name: leo-executing-plans
description: Use when executing an implementation plan with independent tasks in the current session. Dispatches a fresh implementer per task, reviews each diff, and ends at leo-finishing-branch.
---

# Leo Executing Plans

**Adapted from:** Superpowers `subagent-driven-development` (MIT, https://github.com/obra/superpowers).

## Before you start

Read `.agents/leo.md` first. If it does not exist, run `leo-setup`, then continue.

A bug surfaced mid-task (yours or an implementer's) goes to `leo-diagnosing-bugs` first, before any fix dispatch.

Execute a plan task by task. Do a small task yourself, through `leo-tdd`; dispatch a fresh implementer for a task that is a whole piece worth a fresh context (its own tests, more than a one-file edit) or that can run in parallel with others. Either way you read every diff, rerun each task's focused test, and commit. No reviewer runs per task: code review happens once, over the whole branch, in `leo-gauntlet`. Subagents get isolated context and never inherit your session's history; you build exactly what they need and keep your own context for coordination.

**Narration:** keep between-call narration brief; the ledger and the tool results carry the record.

**Continuous execution:** Do not pause to check in between tasks. Execute all tasks from the plan without stopping. The only reasons to stop are the four named below, or all tasks complete. "Should I continue?" prompts and progress summaries waste the user's time.

**Rulings, not stalls.** A running plan does not wait on a human. Conflicts, ambiguities, plan defects, a cap you would have asked to exceed: decide them. The spec is the binding authority, the plan is its argument, and your judgment settles what neither answers. Record every decision in the ledger as `Ruling: <what you decided>. Why: <why>. Cost if wrong: <what it costs>.`, and keep going.

Four things stop you, and only these: an irreversible or destructive operation; a security-sensitive action; a side effect outside this worktree that norms say you ask about first (a merge, a push to a shared branch, a publish); and a plan so broken that every path forward is a guess. For those, stop and ask. Under `leo-mode`, these four are its gates: write them to `gates.md`, and write rulings to `decisions.tsv` instead of the ledger's ruling lines.

## When to Use

Use when a plan exists and its tasks are mostly independent. Without a plan, use `leo-writing-plans` first. When tasks are tightly coupled, or the runtime has no subagent tool, run the same loop yourself: implement each task with `leo-tdd`, keep the ledger, and read your own staged diff against the brief before each commit.

## The Process

1. Setup: worktree, ledger check, read plan, pre-flight scan.
2. Per task: do it yourself when it is small, or dispatch the implementer ([implementer-prompt.md](implementer-prompt.md)) and answer its questions.
3. A report without RED evidence is not DONE: re-dispatch to redo the task test-first.
4. Check ownership, read the diff against the brief, rerun the task's focused test yourself, commit.
5. Clean: append the completion line to the ledger, mark the todo complete.
6. Otherwise rule on any finding that conflicts with plan text, then run fix round R of 3, resuming the implementer. Each round ends with you reading the fix diff and rerunning the focused test.
7. Findings still open after round 3: rethink once (split the task or change the approach, as a ruling, with a fresh implementer), else adjudicate each: park it with a ruling, or stop if every path forward is a guess. Then complete the task.
8. More tasks: repeat from 2. After the last: triage deferred minors and parked findings, one cross-task pass over the merged result, `leo-trust-but-verify` with the scoped checks (the full run is `leo-gauntlet`'s), collect rulings, delete this plan's workspace, `leo-finishing-branch`, whose gauntlet is the code review.

## Setup

Work in an isolated workspace: use `leo-worktrees` to create one or verify the existing one. Never start implementation on `base-branch` without the user's explicit consent. Under `leo-mode`, always work in a worktree, so this consent is never needed.

Conversation memory does not survive compaction, and controllers that lose their place re-dispatch entire completed task sequences. Track progress in a ledger file, not only in todos.

- Each plan owns a workspace: at skill start, run this skill's `bash scripts/plan-workspace PLAN_FILE`. It prints the plan's git-ignored directory (under `<repo-root>/.agents/executing-plans/`), home to every artifact for THIS plan: ledger, briefs, reports. Another plan's directory is never yours to read or write. Run this skill's scripts from the repo's working tree by their absolute path (`bash <this skill's directory>/scripts/<name>`), not after `cd` into the skill directory: they find the repo from the current directory, and from the skill directory the workspace would land in the plugin cache. Outside a git repo they refuse.
- Check for this plan's ledger at `<workspace>/progress.md`. If its first line names your plan file, tasks with a `Task <N>: complete` line are DONE: do not re-dispatch them; resume at the first task without one. A task whose last line is a fix round is mid-loop: resume the loop at the next round. A ledger whose first line names a different plan file is another plan's progress: leave it and start your own.
- Create the ledger with its identity as the first line: `# Ledger — plan: <plan file path>`. After compaction, trust the ledger and `git log` over your own recollection: the commits it names exist in git. `git clean -fdx` destroys the workspace (git-ignored scratch); recover from `git log`.

Read the plan once, note its context and Global Constraints, and create a todo per task. If the plan names a spec, read that too: conflicts inside the plan resolve against it. A plan with no reachable spec gets a ledger note saying so; rulings made without one are provisional.

Before dispatching Task 1, scan the plan once for conflicts, writing down what you checked:

- tasks that contradict each other or the plan's Global Constraints
- anything the plan mandates that the review rubric treats as a defect (a test that asserts nothing, verbatim duplication of a logic block)

The scan's output is a table, not a verdict. One row for every pair of tasks that share a file or an interface: the two tasks, what one produces against what the other consumes, and what you found. One row for every task: whether its own text agrees with itself (the tests it specifies against the code it specifies, the files it creates against the files it later touches). "The scan is clean" without those rows is not a scan you ran.

Write the table to the ledger. Rule on everything you find before execution begins, each finding against the plan text that mandates it, and record each ruling beside its row. Then dispatch Task 1; your per-task check remains the net for conflicts that only emerge from implementation. The same table tells you which tasks may run in parallel.

## Model Selection

<!-- leo:subagent-model -->
**Subagent model.** Do the work yourself by default. Delegate when it pays: independent pieces that can run in parallel, a wide search or long read whose details you will not need again, or a run whose output would flood your context. Keep small work inline: one-file edits, git and gh commands, reading a diff, posting a comment. A delegated agent gets a whole coherent piece (build, check, report), not one step, because each fresh agent pays to rebuild context. Finished work still gets one independent check: the gauntlet's review and final verify. A delegated agent uses `subagent-model` from `.agents/leo.md` when it is set; otherwise one tier below your own model in the same vendor family, or your own model when you are on the smallest tier or cannot name it.
<!-- /leo:subagent-model -->

Implementers take that model. Set it explicitly when dispatching, because an omitted model inherits yours. One adjustment: an implementer BLOCKED for lack of reasoning is re-dispatched one tier up, never above your own.

A task that needs an architecture or design decision is not delegated: decide it yourself, ledger the ruling, and put the decision in the brief.

## The Task Loop

**Batch small same-shape work.** When the plan lists several tasks that are each a small, independent edit of the same kind (the same one-line fix, constant change, or field addition repeated across files), do not dispatch one subagent per task. Compose ONE dispatch brief listing every file and its change, send the whole batch to a single subagent, and check its diff as one unit. Reserve one-dispatch-per-task for work that needs its own judgment, its own tests, or a diff worth checking on its own.

Everything you paste into a dispatch prompt, and everything a subagent prints back, stays resident in your context and is re-read on every later turn. Hand artifacts over as files.

**Waiting on dispatched subagents:** never poll a wait interface with short timeouts, and never sit in a silent, open-ended wait. While you have local work (ledger updates, checking a finished task, reading reports), keep working; child results arrive on their own. When genuinely idle, wait in bounded stretches (five to ten minutes, where your platform allows); between stretches post one line of status, list your live children, and chase any that finished without reporting.

**Parallel tasks.** One subagent per task; dispatch tasks together only when, per the pre-flight table, they share no file and none consumes an interface another produces. At most 3 implementers are in flight at once; the rest queue, because each one past three adds checks, memory and review load faster than it saves time. Each dispatch lists the files the task owns. Otherwise dispatch one at a time. When a batch reports, take the tasks one by one through steps 2 to 5.

Parallel implementers each work in their own worktree (`leo-worktrees`), so two writers never share files or a test run. They cannot see each other's new helpers, which the cross-task pass catches. Brief them to write git commands with an explicit path (`git -C <absolute worktree path> ...`) and never to run git in the main checkout: a failed `cd` otherwise runs the command against the main branch. You bring each finished task's diff into the branch yourself.

### 1. Dispatch the implementer

Record BASE (`git rev-parse HEAD`) and the output of `git status --porcelain --ignored` before dispatching; the diff, the fix rounds and the ownership check need them. For a parallel batch, one BASE serves the whole batch.

- **Task brief:** run this skill's `bash scripts/task-brief PLAN_FILE N`. It extracts the task's full text to a uniquely named file and prints the path. The brief is the single source of requirements. Your dispatch contains: (1) one line on where this task fits in the project; (2) the brief path, introduced as "read this first — it is your requirements, with the exact values to use verbatim"; (3) the files the task owns; (4) interfaces and decisions from earlier tasks that the brief cannot know; (5) your resolution of any ambiguity you noticed in the brief; (6) the report-file path and report contract. Exact values (numbers, magic strings, signatures, test cases) appear only in the brief. Never make a subagent read the whole plan file.
- **Report file:** name it after the brief (brief `…/task-N-brief.md` → report `…/task-N-report.md`) and put it in the dispatch prompt. The implementer writes the full report there and returns only status, files changed, a one-line test summary, and concerns.
- A dispatch describes one task, not the session's history: no accumulated prior-task summaries. A fresh subagent needs its task, the interfaces it touches, and the global constraints.
- **Test-first:** the implementer template requires `leo-tdd` and a report with RED and GREEN evidence.
- **Control files:** the brief forbids edits under `.agents/` other than the report file: the adapter and the ledger decide how the work is judged, and a worker does not write its own rules.
- **The bar:** the brief is the whole bar. The implementer adds no check, gate, sign-off or review round above it (the template says so).
- **No git:** the implementer does not commit or change git state; you do. If the brief has commit or push steps, the dispatch tells it to skip them.
- **No nesting:** the implementer never dispatches subagents, helpers or reviewers. Your check arrives after the report; code review is the gauntlet's.
- If an earlier task parked a finding in the area this task touches, carry a pointer to that ledger entry in the dispatch.
- Record the implementer's agent identity; fix rounds resume this agent.

Template: [implementer-prompt.md](implementer-prompt.md)

### 2. Handle the report

Implementers report one of four statuses:

**DONE:** first gate on the report file. A report without RED evidence (a failing run before the implementation) for a task that changes behavior is not DONE: re-dispatch the implementer to redo the task test-first with `leo-tdd`. A RED shown after the code was written does not count. Then integrate the task:

1. `git status --porcelain --ignored`, compared with the copy you recorded before dispatch, shows new or changed entries only for the files the task owns and its report file. Anything else, including any ignored file under `.agents/`, is an ownership violation: send it back. Plain `git status` misses edits to ignored control files.
2. Read the diff before committing: `git add -A -- <owned files>` then `git diff --cached -- <owned files>`. You read every diff against the brief (see Check the task).
3. Rerun the task's focused test yourself (the test files the report names, through `test` narrowed to them). With no reviewer per task, this is the only run that is not the implementer's own.
4. Commit only those files. A commit hook may reformat; check `git status --porcelain` afterwards.

**DONE_WITH_CONCERNS:** read the concerns before proceeding. If they are about correctness or scope, address them before your check. If they are observations (e.g. "this file is getting large"), note them and proceed.

**NEEDS_CONTEXT:** provide the missing information and re-dispatch.

**BLOCKED:** assess the blocker: a context problem gets more context on the same model; a task needing more reasoning goes one tier up; a task too large is broken into smaller pieces; a wrong plan gets a ruling on the correction, ledgered and carried in the re-dispatch.

**Never** ignore an escalation or force the same model to retry without changes. If the implementer asked questions, before starting or mid-task, answer clearly and completely and don't rush it into implementation.

### 3. Check the task

You check each task against its brief; nothing else reviews it before the gauntlet. Implementer self-review never replaces your check.

- **Spec:** every requirement in the brief has code in the diff and a test that exercises it, with the brief's exact values. A requirement that lives in unchanged code or spans tasks is yours to confirm from the plan and the earlier tasks.
- **Evidence:** the RED in the report fails for the reason the brief expects, and your own rerun of the focused test passes.
- **Scope:** the diff touches only owned files and adds nothing the brief did not ask for.

Bugs, standards and security are not this check's job: `leo-gauntlet` reviews the whole branch once, and a finding there costs one fix wave instead of one review per task. A gap you find here is a finding: it enters the fix loop.

### 4. The fix loop

The loop triggers when your check finds a missing requirement, a failing focused test, a RED that does not fail for the expected reason, or a scope violation. Two routes leave it immediately:

- Record minor observations in the ledger as you go (`Task <N>: minor (deferred): <one-liner>`); the After the Last Task triage reads that list. They never enter the loop.
- A finding that conflicts with what the plan's text requires is yours to rule on: weigh it against the plan text, decide with the spec as the binding authority, and ledger the ruling before you act on it. Do not dispatch a fix that contradicts the plan without a recorded ruling.

Everything else enters the loop. A fix round is one fix dispatch, then you read the fix diff, rerun the focused test, and commit, as in step 2. Three rounds at most per task, because a fourth attempt at the same approach mostly burns tokens on a wrong one:

**Each round resumes the original implementer** with the open findings verbatim. If your runtime cannot send another message to a live subagent, dispatch a fresh implementer carrying the brief path, the report-file path, and the findings; the report file is the persistent memory either way. The implementer fixes, reruns the tests covering the amended code (a behavior fix gets its own RED then GREEN), appends its fix report to the same report file, and returns the short contract.

**After each round,** append to the ledger: `Task <N>: fix round <R>/3 (<X> addressed, <Y> open — <finding one-liners>; commits <a7>..<b7>)`

A finding on a task you dispatched goes back to its implementer rather than being fixed by you: the implementer holds the context, and your check stays independent of the fix. A finding on a task you did yourself, you fix through `leo-tdd`; the gauntlet is then its independent check.

**The breaker.** When round 3 still leaves findings open, stop dispatching fixes and rethink: the approach is likely wrong, not the last edit. Once per task, rule on a different approach or split the task into smaller pieces, ledger the ruling, and dispatch a fresh implementer with the new brief; it gets its own three rounds. If that also stalls, adjudicate each open finding yourself:

- **Not a real problem, or contestable:** park it: `Task <N>: parked: <finding>. Ruling: <why the code stands>.`. The triage step sees both sides.
- **Real, but nothing downstream builds on it:** park it the same way, with a ruling that says it is real and deferred.
- **Real and load-bearing** (a later task builds on it, or it reveals a plan defect): rule on the smallest change that unblocks the dependent work, ledger it as `Task <N>: Ruling: <finding>. Decision: <what you decided and why>.`, and carry it into the next task's dispatch. When the defect leaves every path forward a guess, it is a stop: hand it to the user.

Adjudicate only at the cap; adjudicating earlier to end a loop is pre-judging. Every adjudication is a ledger entry; a silent discard is forbidden.

### 5. Complete the task

When your check comes back clean, or every open finding is parked with a ruling at the cap, append the completion line to the ledger in the same message as your other bookkeeping:

- `Task <N>: complete (commits <base7>..<head7>, checked)`
- `Task <N>: complete (commits <base7>..<head7>, <K> parked)` after a tripped breaker

Then mark the todo complete and move on. Do not move on while a finding is neither fixed nor parked with a ruling at the cap.

## After the Last Task

1. **Triage.** Read the ledger's deferred-minor and parked lines. Any that affects correctness goes out as ONE fix dispatch with the complete list; you read and check that fix range as in step 2. Adjudicate residuals as in the breaker.
2. **Cross-task pass.** After tasks that ran in parallel have landed, and before the final review, run ONE read-only pass over the merged result that looks only for what two tasks each wrote: duplicate helpers, constants, sentences, and types, and per-task copies of the same check. Fix every finding, through a fix dispatch, before the branch is finished. Each task is locally minimal and globally duplicated; only a pass over the merged tree sees it.
3. **Format, by you.** Run `format` on the final tree when `formatting-owner` is `command`.
4. **Verify, by you.** Run `leo-trust-but-verify` on the branch: its `scripts/verify`, without `--full`, runs `typecheck-changed` (or `typecheck` when that is blank), `lint`, `test`, and `build` from `.agents/leo.md` on the final tree. Implementers and you stop at these scoped checks; the full `typecheck` belongs to `leo-gauntlet`'s final stage. Reports are claims; this run is evidence, and its verdict, not your impression, says whether the work is done. A failure goes back through one fix dispatch with the complete failure list, then you run this step again.
5. **Rulings.** Before you delete anything, collect every ledger line containing `Ruling:` (preflight rulings, parked findings, breaker adjudications, all of them) into your final message under "Rulings I made", in the order you made them, each with what it costs if wrong. The list is exhaustive. It is the only place the decisions you took on the user's behalf reach them.
6. **Clean up.** Delete this plan's workspace (`rm -rf <workspace>`); the git history is the record now. Sibling directories belong to other plans: leave them alone.
7. **Finish.** Use `leo-finishing-branch`. Its `leo-gauntlet` run is the code review for the whole plan, and its findings go out as one fix wave with the full list.
