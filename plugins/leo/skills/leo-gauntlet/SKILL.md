---
name: leo-gauntlet
description: Use before opening a pull request: the full pre-merge gate. Reviews, live-checks and verifies the diff, fixes findings, writes a pass/fail report.
---

# Leo Gauntlet

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

A thin orchestrator: each stage is its own skill. Run from the repo root; `base-branch` must be set.

**Subagent model:** see `leo-setup` (Subagent model).

Create the report directory with a self-ignoring `.gitignore`, so reports never enter the tree hash or a commit:

```bash
mkdir -p .agents/gauntlet
printf '*\n' > .agents/gauntlet/.gitignore
```

## Stages

Run in this order, so reviews see final code:

| # | Stage | Notes |
|---|---|---|
| 1 | `leo-simplify` | Its edits go in the edit list. |
| 1b | Mechanical checks | Below. |
| 2 | Review | Below: inline for a small diff, otherwise review lanes. |
| 3 | `leo-live-check` | Conditional; below. |
| 4 | `leo-trust-but-verify` | Once, after the auto-fix loop: `scripts/verify --full`, the only full run of the checks for this PR, and its verdict. Never reuse an earlier verdict. |

A stage that cannot run is `not run: <reason>` and fails the result; only stage 3, and stage 1b with nothing configured, may be skipped.

**Stage 1b.** Run each check the adapter names once: `unused-code`, `cycles`, `copies` (a report to read, not pass/fail) and any guard tests the project's rules name. A failure is a `high` finding; file each real duplicate from the copy report. With none configured, report `skipped: no mechanical checks configured` and suggest adding them through `leo-setup`; that does not fail. A configured check that errors is `not run` and fails.

When `ci-runs-checks` is `no` or blank, the gauntlet is the gate: stage 4 runs `scripts/verify --full --gate` instead of `verify --full`, and the report says which ran, with its output.

### Stage 2: review

The diff is the branch's whole change: `git diff --merge-base <base-branch>` plus untracked files (`git ls-files --others --exclude-standard`, read in full).

**Scale to the change.** A small diff has about 50 changed lines or fewer (`git diff --shortstat --merge-base <base-branch>`, plus untracked lines) and touches no `Risk areas` entry, no `security-paths` glob, no migration, nothing under `.agents/` and no agent-instruction file. When `security-paths` is blank (`--field` prints `run`), a small diff also touches no auth, session or permission code, no entry point (a route, handler, webhook or proxy), no query scoped to one tenant or account, and no dependency manifest or lockfile; Security then covers it through this pass. When `--field` prints `closed`, no diff is small. Review a small diff yourself in one pass, through `leo-code-review`'s bugs and standards lenses, `leo-security-review`'s checklist and, when the Performance lane would run, `leo-performance-review`'s checks, confirming each finding by reading the code it names; a fresh reviewer would spend more rebuilding context than the review costs. Record `scale: small`. Every other diff gets the lanes and `scale: full`: each lane that runs is its own subagent, even when you have already read the diff, because the lanes are the change's independent review. Never review a full diff inline.

Tiers, used here and by `leo-mode`:

- `mid`: `subagent-model` when set, otherwise the middle tier of your vendor family.
- `strong`: the most capable tier in your vendor family that is not its most expensive one.
- `other-vendor`: a model from another vendor through its CLI (for example `codex exec`), when installed and authenticated. Otherwise `strong`, and the report says "single vendor".

| Lane | Runs when | Reviewer | Verifier must show | Skill |
|---|---|---|---|---|
| Code | Always | `strong` | Bugs: a concrete path or input that fails. Standards: the rule ID and text, matched at `file:line`. Spec: each acceptance item mapped to diff lines or flagged missing; you verify the spec lens yourself. | `leo-code-review`, three lenses in one pass |
| Security | The diff touches a `security-paths` glob, a `Risk areas` entry, anything under `.agents/`, or an agent-instruction file (`AGENTS.md`, `CLAUDE.md`, a skill or rules file). A blank `security-paths` means every diff, inline for one that "Scale to the change" calls small. | `strong` | A reachable entry point and who can call it | `leo-security-review` |
| Performance | The diff touches a `performance-paths` glob; with the field blank, the data layer, queries, the frontend bundle or the mobile runtime. Inline for a small diff. | `mid` | A measurement: query count, `index-check-command`, `bundle-budget-command`, `benchmark-command` (with `BENCH_URL` set to a locally served production build), or timing | `leo-performance-review` |

Read both path fields from the base branch, so a diff cannot narrow its own lanes: from this skill's directory, `scripts/live-fingerprint --field security-paths <base-branch>`, and the same for `performance-paths`. Each prints globs one per line (a comma list is split), `run` when the field is blank or holds only an HTML comment, or `closed` when the base cannot be read, has no adapter, or is HEAD on an unmerged branch; a lane reads `closed` as a blank field. A lane with globs runs when `git diff --name-only --merge-base <base-branch> -- <globs>` or `git ls-files --others --exclude-standard -- <globs>` prints anything. When `verify` printed `security lane: on`, Security runs too. A lane that does not run is listed with its reason.

At most 3 reviewers run, in parallel on the same diff, and none runs builds, tests or installs or spawns agents of its own: the checks belong to stage 4.

- Findings carry severity `blocker`, `high`, `medium` or `low`, as `leo-code-review` defines them, inline reviews included; map any other scale onto these.
- A `high` or `blocker` finding gets a verifier from another vendor than its reviewer (`other-vendor`, or `strong` when the reviewer is `other-vendor`). It rules `confirmed`, `refuted` or `can't tell` with evidence; both rulings need the failure walked step by step to where it does or does not reach, and refuting a security or correctness finding needs a script or test run against the real code. You decide `can't tell`.
- You confirm or dismiss each `medium` finding yourself by reading the code. Dismiss it only when the code shows the failure cannot happen, and cite where; "rare", "bounded" or "unmeasured" is no reason. Never lower a finding's severity: confirm it or dismiss it. A confirmed `medium` is fixed, unless it is a judgment call (auto-fix step 2). `low` findings are reported, not verified or auto-fixed.
- Dismiss "what if X is null" unless a caller can pass null, and "I would have done it differently". Scrutinize a lone model's security or correctness finding before dismissing it.

**Tests, by you.** When the diff adds or changes tests, or changes tested code, prove each new or changed test fails on the base and passes on the head: `leo-mode`'s `scripts/base-head --expect-fix --with <test file> <base-branch> -- <test command>`, narrowed to the changed test files. A new test that also passes on the base proves nothing about the change: report it, unless it pins behavior the change leaves alone.

### Stage 3: live check

Skip `leo-live-check` only when one holds, and record which:

- No changed path matches a `customer-facing` glob and nothing a customer sees or receives changed.
- `.agents/gauntlet/live-<fingerprint>.txt` exists for the current fingerprint and ends `live-check fingerprint: <hash> result: pass`; cite it.

The current fingerprint, from this skill's directory: `scripts/live-fingerprint <base-branch> <customer-facing entries, quoted>`. Any customer-facing edit since, including an auto-fix, changes it. A `result: fail` line never allows a skip.

## Auto-fix loop

After stages 1-3:

1. Fix findings the verifier `confirmed`, `medium` findings you confirmed, and `can't tell` findings you confirm by reproducing or tracing them, judgment calls excepted.
2. Report judgment calls; never auto-fix them. A judgment call is a finding where the current behavior may be what was meant: a product or design choice, an auth or access rule, a security tradeoff (capping, expiring or clearing state is one when dropping an entry would let a blocked, counted or used value through again or lose an audit record, as with lockout or rate-limit counters, nonces, replay or used-token ids, deny lists; this holds even when the growth is also a bug), an ambiguous requirement. It stays one even when a verifier confirms the finding is true. A bug, where the code does not do what it was meant to, is never one, even when its fix involves a choice: fix it the smallest way that removes the failure, and name the choice in the report.
3. Behavior fixes go through `leo-tdd`, failing test first; simplify and style fixes need no new test.
4. Re-review only the round's fix diff, by the lane that raised the finding, with the earlier findings as a list it does not repeat. Tests: `test` scoped to the touched package, plus `typecheck-changed` when set. Each round spawns a fresh reviewer; resuming one waits for plan Task 27's cache numbers, since a resumed agent can drop directives.
5. At most 2 rounds; findings still open go in the report.

Then stage 4, once, on the final tree; it does not run between rounds. A failure is fixed (a round) and stage 4 runs again; a second failure fails the result. Never commit, push or stage; list every edit.

## Report

Compute the tree hash last, after the final edit: `scripts/tree-hash` (HEAD plus every working-tree change). Write `.agents/gauntlet/<tree hash>.md`; its first three lines are exactly:

```
tree: <hash>
verdict: PROVEN|NOT YET|CAN'T PROVE
result: pass|fail
```

`verdict` is the final `leo-trust-but-verify` run's. Then:

1. Findings table, merged and deduplicated, ranked by severity: `severity | stage | file:line | finding | status` (`fixed`, `open`, `judgment call`, `pre-existing`). A `pre-existing` finding is already on the base branch and never fails the result; a check red on the base is still NOT YET. A report for a new tree carries forward earlier findings whose code is unchanged, with their status.
2. Per-stage status: `ran`, `skipped: <reason>` (cite the earlier run for a fingerprint skip) or `not run: <reason>`, the count fixed, and for stage 2 `scale: small` or `scale: full`.
3. Edit list: every file the gauntlet changed and why.
4. A finding that recurs across runs or branches is fixed at its source too (a lint rule, a test, a rules-file entry), or listed as a follow-up that does.

`result: pass` needs verdict `PROVEN` and no open `high` or `blocker`. Then run `scripts/gate-check <tree hash>`; when it fails, fix the report, not the check. Any later edit changes the tree hash and invalidates the report.

Finish with the report path, the three header lines and the open findings. Do not call the branch ready unless `result: pass`.
