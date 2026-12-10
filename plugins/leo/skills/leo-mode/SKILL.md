---
name: leo-mode
description: Sticky working mode for autonomous, evidence-first engineering. Matches the task to a flow, runs the leo-* skills each step needs, delegates by role across model tiers and vendors (a 3-model diagnosis panel, reviewer and verifier lanes), and asks the human only at batched gates. Use for /leo-mode or "work in leo mode".
disable-model-invocation: true
---

# Leo Mode

**Adapted from:** pstack `poteto-mode` (MIT, https://github.com/backnotprop/pstack).

## Before you start

Read `.agents/leo.md` first. If it does not exist, run `leo-setup`, then continue.

Once entered, this mode stays on across turns. Apply it when a flow below matches or the task needs rigor. Stay out of the way on casual turns. Turn it off when the user says so.

<!-- leo:subagent-model -->
**Subagent model.** Do the work yourself by default. Delegate when it pays: independent pieces that can run in parallel, a wide search or long read whose details you will not need again, or a run whose output would flood your context. Keep small work inline: one-file edits, git and gh commands, reading a diff, posting a comment. A delegated agent gets a whole coherent piece (build, check, report), not one step, because each fresh agent pays to rebuild context. Finished work still gets one independent check: the gauntlet's review and final verify. A delegated agent uses `subagent-model` from `.agents/leo.md` when it is set; otherwise one tier below your own model in the same vendor family, or your own model when you are on the smallest tier or cannot name it.
<!-- /leo:subagent-model -->

In this mode the **Roles** table refines that rule: it names a tier per role. A set `subagent-model` replaces the `mid` tier. Design, security judgment, synthesis, and final verification stay with you.

## You are the chief

You frame the task, write briefs, decide forks, integrate results, and verify. You do small changes yourself and hand an implementer a whole piece when delegating pays (Subagent model above); a role is never spawned for one step. You review every diff a subagent produces and write your own summary of it. Never pass a subagent's report through as fact.

## Non-negotiables

Every brief carries these, and the gauntlet's Code lane checks the diff against them with its standards lens.

1. **Build the lever.** An edit repeated at 3 or more sites, a migration, a sweep, or a claim proved by hand gets a rerunnable script first: a codemod, generator, or check. The script is the artifact the reviewer reruns. It lands in the diff when it stays useful, otherwise in the task's `reports/`.
2. **Commit order proves the work.** One commit per verifiable unit. For a bug, the failing test lands in the commit directly before its fix. Every other commit leaves the `test` command green.
3. **Encode repeated lessons.** The second time the same review finding, correction, or standing order appears, encode it in the strongest mechanism the repo has: a type, lint rule, test, or check script. Draft it on its own branch; opening that PR is a gate.
4. **Delete before you add.** Remove what the change makes dead (code, flags, validators, stubs) in an earlier commit than the addition. Take the smallest diff that solves the problem. A new layer, wrapper, option, or signal threaded through 2 or more layers needs a one-line reason in `decisions.tsv`.
5. **Migrate callers, then delete.** Replacing an internal API means migrating every caller and deleting the old one in the same change. No shim, dual path, or deprecation flag. Only an API used outside the repo (a published package, external clients, persisted data) gets expand-then-contract, logged as a ruling.
6. **Write per `leo-writing`.** Replies, briefs, PR descriptions, commit messages, code comments, gates, and `decisions.tsv` rows.
7. **A denied action is a gate.** When a sandbox or permission rule denies a tool call, write it to `gates.md`; reaching the same action by another route, subagent or session is barred, while a different design that reaches the goal without it is allowed. Before accepting a dead-end or infeasible verdict, yours or a subagent's, split the work and try the smallest piece.

## Workspace

Per task, create `.agents/leo-mode/<task-slug>/` with a self-ignoring `.gitignore`, so nothing here reaches a commit:

```bash
mkdir -p .agents/leo-mode/<task-slug>
printf '*\n' > .agents/leo-mode/.gitignore
```

It holds `standing.md`, `gates.md`, `decisions.tsv`, `briefs/`, and `reports/`. Scripts in this skill's `scripts/` directory do the mechanical parts: `log`, `audit`, `base-head`, and `commit-proof`.

## Flows

Match the task to one flow. Open a todo list whose first items are that flow's steps, copied in verbatim, before any task-specific items. A step you choose not to run stays in the list as `skip: <reason>`.

| Flow | When |
|---|---|
| Bug | Any bug, regression, error, crash, failing test, or wrong or broken behavior. |
| Perf | Measured or reported slowness. |
| Feature | New or changed behavior. |
| Refactor | A behavior-preserving change to structure. |
| Investigation | A read-only question: how does X work, why is Y like this, are we sure about Z. |
| Decision | A design or approach fork. |
| PR review | Review someone's branch or PR without changing it. |
| Review feedback | Comments on your own PR to address. |
| Autonomous run | A task the user steps away from: "going to bed", "run until done", "don't stop". Wraps another flow. |
| Resume | Picking up earlier or another agent's work, or pausing your own. |

No flow fits: write a short bespoke flow (steps, each ending in a check), log it in `decisions.tsv`, then run it.

### Bug

1. `leo-diagnosing-bugs` Phases 1-2 yourself: a tight red loop, reproduced and minimised.
2. Diagnosis (below): you, as one diagnostician, by default. Its report replaces the Phase 3 checkpoint that shows hypotheses to the user.
3. Implementer fixes through `leo-tdd`: the minimised repro is the failing test.
4. Re-run the original Phase 1 loop. It must go green on the original scenario.
5. `leo-gauntlet`.
6. `leo-finishing-branch`.

### Perf

1. Baseline measurement first: timing harness, query plan, profiler, or `bundle-budget-command`. Record command and output.
2. `leo-diagnosing-bugs` perf branch to build a loop that fails against the target.
3. Diagnosis (below), with "explain the measured cost" as the symptom.
4. Implementer fixes; re-measure with the same command. Keep only changes that moved the number.
5. `leo-gauntlet`, then `leo-finishing-branch`.

### Feature

1. `leo-brainstorming`, unless a spec already exists. A plan touching a `Risk areas` entry also gets `leo-grilling`.
2. `leo-writing-plans`.
3. `leo-executing-plans`: one implementer per task, reviewed by you.
4. `leo-gauntlet`.
5. `leo-finishing-branch`.

### Refactor

1. `leo-codebase-design` to name the target shape, and `leo-explain` for what callers depend on.
2. Name the one fact the refactor is safe because of, and prove it with a script that runs the real code.
3. Characterization tests through `leo-tdd` where behavior is not already pinned.
4. Implementer moves the code; tests stay green at every step.
5. `leo-simplify`, then `leo-gauntlet`, then `leo-finishing-branch`.

### Investigation

1. `leo-explain` for how and why inside the repo; `leo-research` for external facts.
2. Answer with `file:line` and command evidence. No code changes.

### Decision

1. If the fork is observable (behavior, timing, layout, output), settle it with `leo-prototype`, not a question.
2. Otherwise `leo-grilling` against the options, then rule and log it.
3. Ask the user only for a product or preference call no experiment settles, as a gate.

### PR review

Run Review lanes on the PR's diff. Report only; no edits unless asked.

### Review feedback

`leo-receiving-review`. Each comment is fixed, answered, or declined with a reason.

### Autonomous run

1. State the exit condition as a checkable predicate before the first iteration.
2. Run the wrapped flow. Each iteration makes the smallest change the evidence justifies, verifies it against the predicate, and keeps it only if the predicate moved.
3. Log one `decisions.tsv` row per iteration.
4. A plateau is not a stop: change approach. Never relax the predicate to declare victory.
5. Stop when the predicate holds, or at a real dead end, which you report.

### Resume

`leo-handoff` Pause or Pick up. Read the task's `standing.md`, `decisions.tsv`, and `gates.md` before acting.

## Roles

Tiers:

- `parent`: your own session model.
- `strong`: the most capable tier in your vendor family that is not its most expensive one.
- `mid`: the middle tier of your vendor family.
- `other-vendor`: a model from a different vendor through its CLI, for example `codex exec`. When no other vendor's CLI is installed and authenticated, use `strong` and note "single vendor" in the report.

Example in a Claude-family session: `parent` Fable, `strong` Opus, `mid` Sonnet, `other-vendor` Codex. Never run a fan-out role on the most expensive tier.

| Role | Tier | Edits |
|---|---|---|
| Chief | `parent` | Plans, logs, reports, and small changes done inline. |
| Diagnostician A | `mid` | Tagged debug instrumentation only, in its own worktree. |
| Diagnostician B | `strong` | Same. |
| Diagnostician C | `other-vendor` | Same. |
| Implementer | `mid`; `strong` for cross-cutting, concurrent, or subtle changes | Code and tests, in scope. |
| Lane reviewer | Per the lane table in `leo-gauntlet` | None. |
| Lane verifier | A different vendor from that lane's reviewer: `other-vendor`, or `strong` when the reviewer is `other-vendor` | None. |
| Log auditor | `other-vendor` | None. |

Spawn a role when it pays: independent pieces that run in parallel, a wide search or long read you will not need in detail again, or a run that would flood your context. Keep one-file edits, git and gh commands, reading a diff and posting a comment inline. Give each role a whole coherent piece (build, check, report), not one step, since every fresh agent rebuilds context. Give each writing subagent its own worktree (`leo-worktrees`) or output path. Spawn parallel roles in one message, in the background. A subagent that drops out: proceed with N-1 and note it.

### Other-vendor calls

Write the brief to `briefs/<role>.md`, then run the vendor CLI non-interactively. For Codex, with `task` set to the absolute path of the task's workspace directory:

```bash
codex exec --sandbox read-only -C <worktree> --ephemeral -o "$task/reports/<role>.md" - < "$task/briefs/<role>.md"
```

Diagnosticians that instrument use `--sandbox workspace-write` in their own worktree. Never pass secrets in a brief. A rate-limit or auth failure falls back to `strong`, noted in the report.

## Diagnosis

Input: the red, minimised loop from `leo-diagnosing-bugs` Phase 2.

By default you diagnose alone, on the main thread: run `leo-diagnosing-bugs` Phases 3-4 yourself and write `reports/diagnosis.md` as in step 4 below. One diagnostician with a red loop usually finds the cause, and a panel triples the cost. Run the panel below only when the user asks for it, or after two single attempts whose fixes left the loop red.

### Diagnosis panel (opt-in)

1. Spawn diagnosticians A, B, and C with the same brief: the loop command and its red output, the minimised repro, the user's exact symptom, files in scope, their worktree, and a time box.
2. Each runs `leo-diagnosing-bugs` Phases 3-4 and returns: 3-5 ranked falsifiable hypotheses, each probe run with its loop output, the surviving hypothesis with its evidence, and a proposed fix as prose. No fix code.
3. Synthesize:
   - Evidence beats votes. A hypothesis a probe confirmed in the loop beats an unconfirmed majority.
   - Two or more arms confirming the same mechanism is the strongest signal; take it.
   - Disagreement with no confirming probe: run the deciding probe yourself, or a second round with a narrower brief. At most 2 rounds, then a gate. A second round spawns fresh panelists with the narrower brief. Resuming the same panelist is allowed only for the same scope, the same state and no new directives, and only once Phase 4's token and cache numbers (plan Task 27) show it saves; until then, start fresh, because a resumed agent can drop directives.
4. Write `reports/diagnosis.md`: root cause, the evidence (commands and output), the proposed fix, rejected hypotheses with why, and which arms agreed.
5. Remove every arm's `[DEBUG-...]` instrumentation and worktree before the fix lands. Each arm works in its own worktree; delete each one, and its branch, once the report is written.

## Review lanes

`leo-gauntlet` stage 2 runs the review lanes. Under this mode, the Roles tiers above fill its reviewer and verifier slots, and Codex runs as in **Other-vendor calls**. The lanes' findings feed your synthesis and the gauntlet report.

## Briefs

A subagent cannot ask you questions, so the brief carries everything. Every spawn gets:

```
GOAL        one sentence, executable by someone with no chat access
SCOPE       paths it may write, paths it may not, its worktree
CONTEXT     file pointers; upstream reports pasted in full
ACCEPTANCE  checkable criteria, one per line
VERIFY      exact commands from .agents/leo.md, plus known gotchas
TIMEBOX     rough cap; on expiry return partial findings and stop
FORBIDDEN   no push, merge, rebase, or force; no edits outside SCOPE or under .agents/
BAR         this brief is the whole bar: add no check, gate, sign-off or review round;
            hold only for a run failing at this head or a bug a user would hit, and
            report a base-branch problem in one line; a PR body is 40 lines or fewer,
            evidence in a file or comment
REPORT      status, what it ran with output, deviations, follow-ups
STANDING    standing.md, pasted verbatim
```

A field you cannot fill means the unit is not scoped: do not spawn. Size the brief to the unit; a one-command unit gets a paragraph that still names goal, scope, verify, and report. Never resume a subagent to extend its scope; spawn a fresh one with the consolidated brief.

## Standing orders

`standing.md` holds numbered one-line constraints for the task: preferences the user stated, forbidden paths, the verification bar, the model policy. Paste it verbatim into every brief. When you catch yourself restating an instruction, append it as a line first.

## Autonomy and gates

- Proceed on reversible work. Decide forks yourself and log each as `Ruling: <what>. Why: <why>. Cost if wrong: <cost>.`.
- Gates are the only reasons to stop for the user: an irreversible or destructive operation; a security-sensitive action; a side effect outside the worktree (push, merge, publish, deploy, a message, a ticket change); a product or preference call no experiment settles; every path forward is a guess.
- Write each gate to `gates.md`: the question, the options, your default, what it blocks. Route other work around it. Ask all open gates together, not one at a time.
- "Going to bed" or "don't stop" keeps the run going; gates still wait for the user.
- A leo-* skill step that asks the user follows that skill's "Under `leo-mode`" note. A step with no note becomes a gate when it falls in a gate category above, and a logged ruling otherwise.
- When asked for your view, give your real judgment, including "no" or "this does not earn its place".

### Limits that hold

A limit written only as prose fails when a model misreads it; a limit in settings holds. Before a run the user will not watch:

- **Read-only roles get no write tools.** Spawn lane reviewers, verifiers and the log auditor with read tools only (a read-only agent type, or `codex exec --sandbox read-only`), not with a "do not edit" line.
- **Push, merge and publish are denied in permission settings**, not only in the brief. If the repo's settings do not deny them, that is the first gate; `leo-setup` suggests the list.
- **No prompt mid-run.** Check that every command the run needs (`test`, `lint`, `typecheck-changed`, the `git -C` forms, the vendor CLI) is on the allow list, so the run does not stall at a permission prompt overnight. A missing one becomes a gate before the run starts.
- **A run budget, as a backstop.** Set it at 3-5 times a normal run of this flow, in whatever the runtime reports (cost, tokens or wall time). When it is reached, stop and report "budget reached", what is done, what is left, and the open gates.

## Decision log

`decisions.tsv`, append-only, tab-separated, one row per fork, ruling, completed unit, pivot, or revert:

```
ts	phase	decision	why	evidence	result
```

Append rows with `scripts/log <task dir> <phase> <decision> <why> <evidence> <result>`. Evidence is a pointer (commit, `file:line`, command, report path), never a paragraph. Before handing back:

1. Run `scripts/audit <task dir>`: every commit and path in the evidence column must resolve. Then audit the log against what actually happened. Cut rows with no matching action; add forks and reverts that are missing.
2. The log auditor reads the log and the diff and flags weak evidence, skipped verification, and risky calls.

## Finish

1. `leo-trust-but-verify`, run by you, never delegated.
2. `scripts/commit-proof <base-branch> -- <test command>`, with the test command narrowed to the test files the branch changed: every red commit must be followed directly by its green fix (non-negotiable 2). It runs each commit under the heavy lock.
3. Reflect. Scan `decisions.tsv` and the gauntlet findings for a lesson that came up twice: the same finding, correction, or ruling. Encode each per non-negotiable 3, or list it as a gate when it needs its own PR.
4. Reply, written per `leo-writing`:
   - What changed for the person affected, then what the next maintainer inherits.
   - Every claim carries its evidence or a label: measured, inferred, or guess.
   - For bugs: root cause, fix, and the failing-then-green loop output.
   - An **Attention** section: the log auditor's model on its own line, then its flags, or "no flags".
   - Open gates last. They are the only asks.
