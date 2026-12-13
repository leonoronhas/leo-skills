---
name: leo-mode
description: Opt-in autonomous mode: delegates by role across model tiers and asks the human only at batched gates. Use only for /leo-mode or "work in leo mode".
disable-model-invocation: true
---

# Leo Mode

**Adapted from:** pstack `poteto-mode` (MIT, https://github.com/backnotprop/pstack).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Once entered, the mode stays on across turns until the user turns it off. Apply it when a flow below matches or the task needs rigor; stay out of the way on casual turns.

**Subagent model:** see `leo-setup` (Subagent model). Here the Roles table names a tier per role; a set `subagent-model` replaces `mid`.

## You are the chief

You frame the task, write briefs, decide forks, integrate results and verify. You do small changes yourself and give a role a whole piece when delegating pays, never one step. Design, security judgment, synthesis and final verification stay with you. You read every diff a subagent produces and write your own summary of it; a subagent's report is never passed through as fact.

## Non-negotiables

Every brief carries these, and the gauntlet's Code lane checks the diff against them with its standards lens.

1. **Build the lever.** An edit repeated at 3 or more sites, a migration, a sweep, or a claim proved by hand gets a rerunnable script first (codemod, generator or check), which the reviewer reruns. It lands in the diff when it stays useful, otherwise in the task's `reports/`.
2. **Commit order proves the work.** One commit per verifiable unit. For a bug, the failing test lands in the commit directly before its fix; every other commit leaves `test` green.
3. **Encode repeated lessons.** The second time a review finding, correction or standing order appears, encode it in the strongest mechanism the repo has (a type, lint rule, test or check script), on its own branch; opening that PR is a gate.
4. **Delete before you add.** Remove what the change makes dead in an earlier commit than the addition, and take the smallest diff that works. A new layer, wrapper, option, or signal threaded through 2 or more layers needs a one-line reason in `decisions.tsv`.
5. **Migrate callers, then delete.** Replacing an internal API migrates every caller and deletes the old one in the same change, with no shim or dual path. Only an API used outside the repo gets expand-then-contract, logged as a ruling.
6. **Write per `leo-writing`**: replies, briefs, PR descriptions, commits, comments, gates and log rows.
7. **A denied action is a gate.** When a sandbox or permission rule denies a tool call, write it to `gates.md`; reaching the same action by another route, subagent or session is barred, while a different design that reaches the goal without it is allowed. Before accepting a dead-end verdict, yours or a subagent's, split the work and try the smallest piece.

## Workspace

Per task, a git-ignored `.agents/leo-mode/<task-slug>/`:

```bash
mkdir -p .agents/leo-mode/<task-slug>
printf '*\n' > .agents/leo-mode/.gitignore
```

It holds `standing.md`, `gates.md`, `decisions.tsv`, `briefs/` and `reports/`. This skill's `scripts/` do the mechanical parts: `log`, `audit`, `base-head` and `commit-proof`.

## Flows

Match the task to one flow and open a todo list whose first items are its steps, verbatim; a step you skip stays as `skip: <reason>`. No flow fits: write a short one (steps, each ending in a check), log it, run it.

| Flow | When | Steps |
|---|---|---|
| Bug | A bug, regression, error, crash, failing test, wrong behavior | `leo-diagnosing-bugs` Phases 1-2 yourself (a tight, minimised red loop); Diagnosis (below), whose report replaces the Phase 3 checkpoint; an implementer fixes through `leo-tdd` with the repro as the failing test; the Phase 1 loop goes green on the original scenario; `leo-gauntlet`; `leo-finishing-branch`. |
| Perf | Measured or reported slowness | A baseline measurement first (timing harness, query plan, profiler or `bundle-budget-command`), command and output recorded; `leo-diagnosing-bugs` perf branch for a loop that fails against the target; Diagnosis with "explain the measured cost" as the symptom; fix and re-measure with the same command, keeping only changes that moved the number; gauntlet; finish. |
| Feature | New or changed behavior | `leo-brainstorming` unless a spec exists, plus `leo-grilling` for a `Risk areas` entry; `leo-writing-plans`; `leo-executing-plans`; gauntlet; finish. |
| Refactor | Behavior-preserving structure change | `leo-codebase-design` for the target shape and `leo-explain` for what callers depend on; name the one fact the refactor is safe because of and prove it with a script on the real code; characterization tests through `leo-tdd`; move the code with tests green at every step; `leo-simplify`; gauntlet; finish. |
| Investigation | A read-only question | `leo-explain` inside the repo, `leo-research` outside it; answer with `file:line` and command evidence, no code changes. |
| Decision | A design fork | An observable fork (behavior, timing, layout, output) is settled with `leo-prototype`; otherwise `leo-grilling` against the options, then rule and log. Only a product or preference call no experiment settles goes to the user, as a gate. |
| PR review | Someone's branch or PR | The gauntlet's review lanes on its diff; report only, no edits unless asked. |
| Review feedback | Comments on your own PR | `leo-receiving-review`; each comment fixed, answered, or declined with a reason. |
| Autonomous run | "Going to bed", "run until done" | State the exit condition as a checkable predicate first; each iteration makes the smallest change the evidence justifies and keeps it only if the predicate moved; one log row per iteration; a plateau means change approach, never relax the predicate; stop when it holds or at a real dead end, reported. |
| Resume | Picking up or pausing work | `leo-handoff` Pause or Pick up; read `standing.md`, `decisions.tsv` and `gates.md` before acting. |

## Skill notes

A leo-* skill run in this mode changes as below; a step that asks the user and is not listed becomes a gate when it falls in a gate category, and a logged ruling otherwise.

| Skill | Under leo-mode |
|---|---|
| `leo-setup` | Do not hold the run on the interview: fill what inspection supports, leave the rest blank, never guess a command, write `.agents/leo.md`, then raise one batched gate with proposed Risk areas, customer-facing globs, `specs-plans-tracked`, the routing block, the standards download, the verify-skill offer and the permissions list. Until answered, treat every changed path as risky and customer-facing. No routing block or standards download before a yes. |
| `leo-brainstorming` | The run replaces the interview: answer each question from the repo, the `tracker` issue and the code; pick the approach as a ruling; an `other-vendor` subagent grills the spec with `leo-grilling`. Gate the design only when it touches a `Risk areas` entry or rests on a product or preference call (default in `gates.md`, keep working); otherwise continue to `leo-writing-plans` and list the spec in the final reply. |
| `leo-grilling` | Grill the spec yourself or through an `other-vendor` subagent, answering from the repo first. A question only the user can answer (product, preference, a `Risk areas` entry) goes to `gates.md` with your answer as default; every other open point is a ruling. |
| `leo-diagnosing-bugs` | A request for more than the redacted output, and a bug with no loop possible, are gates that hold that bug while other work continues. The Diagnosis report replaces the Phase 3 checkpoint. When three fixes fail, run a second panel round with the shared premise as the brief; still no convergence is a gate. |
| `leo-tdd` | An exception to test-first is a ruling naming the substitute check, not a question. Record the seams and why as a ruling instead of asking; the gauntlet reviews them. Not knowing how to test is a gate. |
| `leo-untangle-codebase` | Write the additions question to `gates.md` with the default "neither" and keep working; pick up additions only after the answer. Changing an interface other repos or services consume is a gate. |
| `leo-writing-plans` | The run is the request for execution: continue. |
| `leo-executing-plans` | Always in a worktree, so no consent is needed for `base-branch`. Its four stop conditions are gates; rulings go to `decisions.tsv`, not the ledger. |
| `leo-worktrees` | The mode is the consent: create the worktree without asking. A denied `git worktree add`, or an install with nothing documented, is a gate. |
| `leo-receiving-review` | Implement the clear items that do not depend on an unclear one; each unclear item goes to `gates.md` with your best reading as default, holding only related items. A platform limitation or a conflict with the user's decisions is a gate (the problem, your recommendation, what it blocks). Each push wave, and a fourth fix round, is a gate. |
| `leo-live-check` | A missing `dev-url` and a sign-in request are gates; end with `result: fail` and continue other work. |
| `leo-verification-skill` | A question the repo cannot answer is a gate, and so is opening the maintain PR. |
| `leo-finishing-branch` | Skip the menu and run everything up to the push yourself: commit the gauntlet's edits locally (per `leo-writing`, logged as a ruling), and rule on a blank or doubtful base. A blank `test` is a gate; failing checks still stop. Then one gate: "push `<branch>` to `origin` and open a PR against `<base-branch>`", with the exact commands, the gauntlet verdict, and the PR title and description. Never choose merge or discard yourself. |
| `leo-handoff` | Write to `.agents/leo-mode/<task-slug>/resume.md` and point at `decisions.tsv`, `gates.md` and `standing.md` instead of restating them. |

## Roles

Tiers are `leo-gauntlet`'s (`mid`, `strong`, `other-vendor`), plus `parent`, your own session model. Example in a Claude session: `parent` Fable, `strong` Opus, `mid` Sonnet, `other-vendor` Codex. A fan-out role never runs on the most expensive tier.

| Role | Tier | Edits |
|---|---|---|
| Chief | `parent` | Plans, logs, reports, small changes inline. |
| Diagnosticians A, B, C | `mid`, `strong`, `other-vendor` | Tagged debug instrumentation only, each in its own worktree. |
| Implementer | `mid`; `strong` for cross-cutting, concurrent or subtle changes | Code and tests, in scope. |
| Lane reviewer | Per `leo-gauntlet`'s lane table | None. |
| Lane verifier | Another vendor than its reviewer: `other-vendor`, or `strong` when the reviewer is `other-vendor` | None. |
| Log auditor | `other-vendor` | None. |

Spawn a role when it pays: parallel pieces, a wide read you will not need in detail, or a run that would flood your context. Lane reviewers on a full diff always spawn, per `leo-gauntlet`. Each writing role gets its own worktree (`leo-worktrees`) or output path. Spawn parallel roles in one message, in the background; if one drops out, proceed with the rest and note it. When a check is red on the base branch, the first role to find it logs a gate and owns the fix; the others wait for it to land, then update.

**Other-vendor calls.** Write the brief to `briefs/<role>.md` and run the CLI non-interactively; for Codex, with `task` the absolute workspace path:

```bash
codex exec --sandbox read-only -C <worktree> --ephemeral -o "$task/reports/<role>.md" - < "$task/briefs/<role>.md"
```

Instrumenting diagnosticians use `--sandbox workspace-write` in their own worktree. Never put a secret in a brief. A rate-limit or auth failure falls back to `strong`, noted in the report. In the gauntlet's review lanes, these tiers fill the reviewer and verifier slots.

## Diagnosis

Input: the red, minimised loop from `leo-diagnosing-bugs` Phase 2. By default you diagnose alone: run its Phases 3-4 and write `reports/diagnosis.md` (root cause, evidence with commands and output, the proposed fix, rejected hypotheses and why). One diagnostician with a red loop usually finds the cause, and a panel triples the cost.

**Panel, opt-in:** only when the user asks, or after two single attempts whose fixes left the loop red.

1. Spawn A, B and C with one brief: the loop command and red output, the minimised repro, the user's symptom, files in scope, their worktree, a time box.
2. Each runs Phases 3-4 and returns 3-5 ranked falsifiable hypotheses, each probe with its loop output, the survivor with its evidence, and a fix as prose, no code.
3. Synthesize: a hypothesis a probe confirmed beats an unconfirmed majority; two arms confirming one mechanism is the strongest signal. Disagreement with no confirming probe: run the deciding probe yourself, or a second round of fresh panelists with a narrower brief (resuming one waits for plan Task 27's cache numbers, since a resumed agent can drop directives). At most 2 rounds, then a gate.
4. The report also says which arms agreed. Remove every arm's `[DEBUG-...]` instrumentation, worktree and branch before the fix lands.

## Briefs

A subagent cannot ask you questions, so the brief carries everything:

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

A field you cannot fill means the unit is not scoped: do not spawn. Size the brief to the unit. Never resume a subagent to extend its scope; spawn a fresh one with the consolidated brief.

`standing.md` holds numbered one-line constraints the user stated: preferences, forbidden paths, the verification bar, the model policy. A rule you derived yourself is a logged ruling, or a proposal in `gates.md`, not a standing order.

## Autonomy and gates

- Proceed on reversible work. Decide forks yourself and log each as `Ruling: <what>. Why: <why>. Cost if wrong: <cost>.`
- Gates are the only reasons to stop for the user: an irreversible or destructive operation; a security-sensitive action; a side effect outside the worktree (push, merge, publish, deploy, a message, a ticket change); a product or preference call no experiment settles; every path forward a guess.
- Write each gate to `gates.md` (question, options, your default, what it blocks), route other work around it, and ask all open gates together. "Going to bed" keeps the run going; gates still wait.
- When asked for your view, give your real judgment, including "no".

### Limits that hold

A limit written only as prose fails when a model misreads it; a limit in settings holds. Before a run the user will not watch:

- **Read-only roles get no write tools.** Spawn lane reviewers, verifiers and the log auditor with read tools only (a read-only agent type, or `codex exec --sandbox read-only`), not with a "do not edit" line.
- **Push, merge and publish are denied in permission settings**, not only in the brief. If the repo's settings do not deny them, that is the first gate; `leo-setup` suggests the list.
- **No prompt mid-run.** Check that every command the run needs (`test`, `lint`, `typecheck-changed`, the `git -C` forms, the vendor CLI) is on the allow list, so the run does not stall at a permission prompt overnight. A missing one becomes a gate before the run starts.
- **A run budget, as a backstop.** Set it at 3-5 times a normal run of this flow, in whatever the runtime reports (cost, tokens or wall time). When it is reached, stop and report "budget reached", what is done, what is left, and the open gates.

## Decision log

`decisions.tsv`, append-only, tab-separated (`ts phase decision why evidence result`), one row per fork, ruling, completed unit, pivot or revert, appended with `scripts/log <task dir> <phase> <decision> <why> <evidence> <result>`. Evidence is a pointer (commit, `file:line`, command, report path), never a paragraph. Before handing back, run `scripts/audit <task dir>` (every evidence pointer must resolve), then reconcile the log with what happened: cut rows with no matching action, add missing forks and reverts. The log auditor then reads the log and the diff and flags weak evidence, skipped verification and risky calls.

## Finish

1. `leo-trust-but-verify`, run by you, never delegated.
2. `scripts/commit-proof <base-branch> -- <test command>`, narrowed to the test files the branch changed: every red commit is followed directly by its green fix (non-negotiable 2). It runs each commit under the heavy lock.
3. Reflect: a lesson that came up twice in `decisions.tsv` or the gauntlet findings is encoded per non-negotiable 3, or listed as a gate when it needs its own PR.
4. Reply per `leo-writing`: what changed for the person affected, then what the next maintainer inherits; each claim with evidence or a label (measured, inferred, guess); for bugs, root cause, fix and the failing-then-green loop output. Inline only the rulings whose cost if wrong matters and point to `decisions.tsv` for the rest. An **Attention** section gives the log auditor's model on its own line, then its flags or "no flags". Open gates come last; they are the only asks.
