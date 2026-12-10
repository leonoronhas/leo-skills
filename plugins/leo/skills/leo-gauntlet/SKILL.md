---
name: leo-gauntlet
description: Use before opening a pull request, or any time you want the full pre-merge gate. Runs simplify, code, security and performance review, a live check for customer-facing changes, and a final verification, auto-fixes confirmed findings, and writes a pass/fail report keyed to the working tree.
---

# Leo Gauntlet

**Original.**

## Before you start

Read `.agents/leo.md` first. If it does not exist, run `leo-setup`, then continue.

Thin orchestrator. It holds no review logic; each stage is its own skill. Run from the repo root. `base-branch` must be set.

<!-- leo:subagent-model -->
**Subagent model.** Do the work yourself by default. Delegate when it pays: independent pieces that can run in parallel, a wide search or long read whose details you will not need again, or a run whose output would flood your context. Keep small work inline: one-file edits, git and gh commands, reading a diff, posting a comment. A delegated agent gets a whole coherent piece (build, check, report), not one step, because each fresh agent pays to rebuild context. Finished work still gets one independent check: the gauntlet's review and final verify. A delegated agent uses `subagent-model` from `.agents/leo.md` when it is set; otherwise one tier below your own model in the same vendor family, or your own model when you are on the smallest tier or cannot name it.
<!-- /leo:subagent-model -->

## Setup

Create the report directory with a self-ignoring `.gitignore`, so reports never enter the tree hash or a commit, and nothing under `.git/` is written:

```bash
mkdir -p .agents/gauntlet
printf '*\n' > .agents/gauntlet/.gitignore
```

## Stages

Run in this order. Do not reorder; reviews must see final code.

| # | Stage | Notes |
|---|---|---|
| 1 | `leo-simplify` | First. Its edits go in the edit list. |
| 1b | Mechanical checks | Right after simplify, before the review lanes. See below. |
| 2 | Review | See below. A small diff is reviewed by you, inline. Otherwise one Code lane always, Security and Performance when the diff touches their paths: at most 3 reviewers, in parallel, on the same diff. You run the Tests check yourself. |
| 3 | `leo-live-check` | Conditional; see below. |
| 4 | `leo-trust-but-verify` | Last, once, after the auto-fix loop. It runs `scripts/verify --full`, the only full run of the checks for this pull request, and returns the verdict. Never reuse an earlier verdict. |

A stage that cannot run is reported `not run: <reason>` and makes the result `fail`. Only stage 3, and stage 1b when nothing is configured, may be skipped.

### Stage 1b: mechanical checks

Run the commands the adapter names, each once, on the current tree: `unused-code` (unused exports, files, dependencies), `cycles` (import cycles), `copies` (copied code, including copied test code; the output is a report to read, not a pass/fail) and any guard tests the project's own rules name. A failing check is a finding at `high`; read each copy report and file what is a real duplicate. Later stages see the tree after these fixes.

When the adapter names none of these, report the stage as `skipped: no mechanical checks configured`, and add one line to the report suggesting they be added to `.agents/leo.md` through `leo-setup`. This does not fail the result. A configured check that cannot run (the command errors, the tool is missing) is `not run` and fails.

When `ci-runs-checks` is `no` or blank, there is no CI gate: the gauntlet's own run is the gate. Stage 4 then runs `scripts/verify --full --gate` (the adapter's `gate` command, under the heavy lock) instead of `verify --full`, not in addition. The report says which of the two ran and includes its output.

### Stage 2: review

The diff is the branch's whole change: `git diff --merge-base <base-branch>` (committed and uncommitted work) plus untracked files (`git ls-files --others --exclude-standard`, read in full).

**Scale to the change.** A small diff is one of about 50 changed lines or fewer (`git diff --shortstat --merge-base <base-branch>`, plus the lines of untracked files) that touches no `Risk areas` entry, no `security-paths` glob, no migration, nothing under `.agents/` and no agent-instruction file. A blank `security-paths` (`--field` prints `run`, below) runs Security on every diff, so no diff is small. Review a small diff yourself, in one pass, through `leo-code-review`'s bugs and standards lenses and `leo-security-review`'s checklist, and confirm each finding by reading the code it names. Spawn no lane subagents: for a diff this size a fresh reviewer spends more rebuilding context than the review costs. Record `scale: small` in the report's per-stage status; the Tests check and stage 4 run as usual. Every other diff gets the lanes below and `scale: full`.

Tiers, used here and by `leo-mode`:

- `mid`: `subagent-model` when set, otherwise the middle tier of your vendor family.
- `strong`: the most capable tier in your vendor family that is not its most expensive one.
- `other-vendor`: a model from a different vendor through its CLI (for example `codex exec`; see `leo-mode`), when one is installed and authenticated. Otherwise `strong`, and the report says "single vendor".

| Lane | Runs when | Reviewer | Verifier must show | Skill |
|---|---|---|---|---|
| Code | Always | `strong` | Bugs: a concrete execution path or input that fails. Standards: the rule ID and its text, matched at `file:line`. Spec: each acceptance item mapped to diff lines, or flagged missing; you verify the spec lens yourself. | `leo-code-review`, all three lenses (bugs, standards, spec) in one pass |
| Security | The diff touches a `security-paths` glob, a `Risk areas` entry, anything under `.agents/`, or an agent-instruction file (`AGENTS.md`, `CLAUDE.md`, a skill or rules file). A blank `security-paths` means every diff. | `strong` | A reachable entry point and who can call it | `leo-security-review` |
| Performance | The diff touches a `performance-paths` glob. With the field blank: the diff touches the data layer, queries, the frontend bundle, or the mobile runtime. | `mid` | A measurement: query count, `index-check-command`, `bundle-budget-command`, or timing | `leo-performance-review` |

Read both path fields from the base branch, so a diff cannot narrow the lanes that judge it: from this skill's directory, `scripts/live-fingerprint --field security-paths <base-branch>` and the same with `performance-paths`. Each prints the globs one per line (an inline comma list is split), or `run` when the field is blank, holds only an HTML comment, or the base has no adapter. A lane with globs runs when `git diff --name-only --merge-base <base-branch> -- <globs>` or `git ls-files --others --exclude-standard -- <globs>` prints anything. When `verify` printed `security lane: on` (the branch changed an adapter command), Security runs too.

At most 3 reviewer subagents run in this stage, and no lane runs builds, tests or installs: one reviewer with every lens costs one context instead of three, and the checks belong to stage 4. A verifier, when a finding earns one, is the only addition.

**Tests, by you.** When the diff adds or changes tests, or changes tested code, prove each new or changed test fails on the base and passes on the head: `leo-mode` skill's `scripts/base-head --expect-fix --with <test file> <base-branch> -- <test command>`, with the test command narrowed to the changed test files, never the whole suite. A new test that also passes on the base does not prove the change: report it, unless it pins behavior the change leaves alone. This is not a lane: it is a script you run and read.

- A lane's verifier spawns only when its reviewer reports a finding at `high` or above, where a second model earns its cost. You confirm or dismiss each `medium` finding yourself by reading the code it names, and give the reason in the report.
- The verifier rules on each finding: `confirmed`, `refuted`, or `can't tell`, with evidence. Refuted findings are dismissed with the verifier's reason. The orchestrator decides `can't tell`.
- Sort confirmed findings into buckets, keeping each one's severity:
  - **Act on**: correctness, security, or maintainability problems a real PR would block on.
  - **Consider**: legitimate, but unclear whether worth the cost now.
  - **Noted**: valid, not actionable at this stage.
  - **Dismissed**: wrong, nitpick, or missing context, with a one-line reason.
- Filters: a lane that returns only nits means the code is fine; say so. "What if X is null" counts only if a caller can pass null; trace it. "I would have done it differently" is dismissed. If most findings land in Act-on, recheck each against the filters above. Give lone-model security and correctness findings extra scrutiny before dismissing.

- Each lane returns findings with severity `blocker`, `high`, `medium` or `low`; map any other scale onto these.
- A lane's verifier comes from a different vendor than its reviewer: `other-vendor`, or `strong` when the reviewer is `other-vendor`.
- The Code lane runs `leo-code-review`'s three lenses in one pass. No lane spawns subagents of its own.
- Each verdict says how far its evidence got:
  1. Said so.
  2. Pointed at the `file:line`.
  3. Walked the failure step by step and showed whether it reaches.
  4. Ran a script or test against the real code.
  5. Reproduced it in the running app.

  `confirmed` and `refuted` need step 3 or higher. Refuting a security or correctness finding needs step 4.
- `low` findings get no verifier and no check of yours. They are reported and not auto-fixed.
- A lane that does not run is listed with its reason (for example "no performance-paths changed"). Code always runs.

### Live-check skip conditions

Skip `leo-live-check` only when one holds, and record which:

- No changed path matches a `customer-facing` glob and you judge that nothing customer-facing changed (no behavior a customer sees or receives).
- `.agents/gauntlet/live-<fingerprint>.txt` exists for the current fingerprint and its last line is `live-check fingerprint: <hash> result: pass`. Cite that file in the report.

Current fingerprint, exactly as `leo-live-check` computes it, from this skill's directory:

```bash
scripts/live-fingerprint <base-branch> <customer-facing entries, quoted>
```

Any customer-facing edit since that run, including an auto-fix, changes the fingerprint and the stage runs again. A `result: fail` line never allows a skip.

## Auto-fix loop

After stages 1-3 (including 1b):

1. Fix only findings the lane verifier marked `confirmed`, `medium` findings you confirmed in Stage 2, and `can't tell` findings you confirm yourself by reading the code and reproducing or tracing them.
2. Judgment calls (design choice, security tradeoff, behavior change, ambiguous requirement) are reported, never auto-fixed.
3. Behavior fixes go through `leo-tdd`: failing test first. Simplify and style fixes do not need a new test.
4. Re-review only the fix diff: the lane that raised a finding reviews the round's edits, with the earlier findings as a list it does not repeat. A finding already reported is never reported again. For tests, run only the `test` command scoped to the touched package, plus `typecheck-changed` when it is set. Stage 4 does not run between rounds.
   A round's re-review spawns a fresh reviewer. Resuming the earlier reviewer with the fix diff is allowed only for the same scope, the same state and no new directives, and only once Phase 4's token and cache numbers (plan Task 27) show it saves; a resumed agent can drop directives.
5. At most 2 rounds. Findings still open after round 2 go in the report.

Then run stage 4 once, on the final tree. If it fails, fix the failures (that counts as a round) and run stage 4 again; a stage 4 that still fails makes the result `fail`.

Never commit, push, or stage. Every edit is listed in the report.

## Report

Compute the tree hash last, after the final edit, with `scripts/tree-hash` from this skill's directory. It prints the hash of HEAD plus every working-tree change.

Write `.agents/gauntlet/<tree hash>.md`. The first three lines are exactly:

```
tree: <hash>
verdict: PROVEN|NOT YET|CAN'T PROVE
result: pass|fail
```

`verdict` is from the final `leo-trust-but-verify` run. Then:

1. Findings table, merged across stages, deduplicated, ranked by severity: `severity | stage | file:line | finding | status` (`fixed`, `open`, `judgment call`, `pre-existing`). `pre-existing` is a finding that is already on the base branch; it never fails the result, and a check red on the base is still NOT YET. A report for a new tree carries forward the earlier report's findings whose code is unchanged, with their status, instead of finding them again.
2. Per-stage status: `ran`, `skipped: <reason>` (cite the earlier run for a fingerprint skip), or `not run: <reason>`, plus the count fixed. Stage 2 also gives `scale: small` or `scale: full`.
3. Edit list: every file changed by the gauntlet and why.

`result: pass` requires verdict `PROVEN` and no open finding at `high` or `blocker`. Otherwise `fail`.

After writing the report, run `scripts/gate-check <tree hash>`. It fails when the `result:` line disagrees with the verdict and the findings table; fix the report, not the check.

Any edit after the report changes the tree hash and invalidates it. Rerun the gauntlet.

Finish with the report path, the three header lines, and the open findings. Do not claim the branch is ready unless `result: pass`.
