# Changelog

Every change to `plugins/` bumps the version in `plugins/leo/.claude-plugin/plugin.json` and adds an entry here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Before 1.0.0, a minor bump may remove or rename skills.

## [0.14.0] - 2026-12-13

### Changed

- `leo-code-review`: a cache, list or queue that outlives the request or screen that filled it, gains an entry for each new user, request, id or other open-ended input, and is never capped or cleared is at least `medium`. Through 0.12.0, reviewers in every version found such growth and almost always rated it `low`, so it was rarely fixed. A collection over a fixed key set is not covered.
- `leo-performance-review`: the cache check also asks for a size cap or eviction when the keys come from open-ended input. Like the other cache checks, it runs on full-size diffs only.
- `leo-gauntlet`: findings use `leo-code-review`'s severity definitions, inline reviews of small diffs included. Before, the inline path named the four levels without their definitions, so it kept rating the growth `low`. Capping, expiring or clearing state is a judgment call when dropping an entry would let a blocked, counted or used value through again or lose an audit record (lockout or rate-limit counters, nonces, replay or used-token ids, deny lists), even when the growth is also a bug, so the auto-fix never weakens a control on its own.
- Recall eval against 0.12.0, which ran 3 times per case. Small diff reviewed inline, on the shipped text: the growing cache was fixed in 5 of 6 runs, against 0 of 3. Full-size diff, on the text before the last review wording: fixed in both scored runs, against 1 of 3; a third run returned no findings block. Clean cases: none flagged by the scorer on either version (4 cases); one run marked an unrelated test-design `medium` to fix. Small samples; the other bug cases were not rerun.

## [0.13.0] - 2026-12-13

### Added

- `leo-performance-tuning`, run with `/leo-performance-tuning`: makes a running web app or HTTP API faster by measurement. It builds a benchmark of wire bytes, request count and screen-switch time, checks the benchmark against itself for noise, ranks costs, then keeps a fix only when alternating runs show it beats the noise. `list` stops after ranking.
- `leo-performance-tuning/scripts/ab-compare [--may-rise <metric>,...] <runs> <target> <cmd-a> <cmd-b>`: runs both commands alternately and prints per metric the medians, spread, delta and floor (the larger of the spread and 1% of the median), a `moved:` line for the noise check, and a `keep` or `drop` verdict. `--may-rise` names metrics a fix moves cost into, so they do not veto the keep.
- `benchmark-command` under `## Stack` in the `.agents/leo.md` template.

### Changed

- `leo-performance-review`: a Requests and payloads section checks data sent for unopened UI, polling while hidden, serial waterfalls, and saves that block on a list refetch.
- `leo-gauntlet`: the Performance lane accepts `benchmark-command` as its measurement.

## [0.12.0] - 2026-12-13

### Changed

- `leo-gauntlet`: a bug is never a judgment call, even when its fix involves a choice. The gauntlet fixes it the smallest way that removes the failure and names the choice in the report. Judgment calls are now only findings where the current behavior may be what was meant: a product or design choice, an auth or access rule, a security tradeoff, an ambiguous requirement. Such a finding stays a judgment call even when a verifier confirms it. Before, "behavior change" counted, and every bug fix changes behavior.
- `leo-code-review`: a race, a swallowed or mistranslated error, or input the code accepts but should refuse is at least `medium`.
- `leo-security-review` and `leo-performance-review` use `leo-code-review`'s severity definitions.
- Recall eval, small samples. This version ran 3 times per case; the v0.7.1 control ran twice.
  - Small-diff set (5 bugs, 3 clean): final recall rose from 1/5 on 0.11.1 to 2.33/5. The control scores 1.5/5 and flags 1 clean case; this version flags none. Verdict: PASS. Two runs were left at the spend cap.
  - Held-out set (6 bugs, 3 clean): final recall rose from 1.67/6 to 2.33/6. The control scores 2.5/6 and flags 2 clean cases; this version flags none. Verdict: INCONCLUSIVE. One clean run returned no findings block and was not scored.

## [0.11.1] - 2026-12-12

### Fixed

- `leo-gauntlet` runs its review lanes again on a full diff. Since 0.8.0, an orchestrator that ruled a diff `scale: full` often reviewed it alone in one pass. Two rules pushed it there: the shared subagent rule says to do the work yourself by default, and `leo-code-review` told the Code lane to run its lenses itself rather than as a fresh agent. Now every lane that runs is its own subagent. The subagent rule, `leo-code-review` and `leo-mode` all name that exception.
- Recall eval, one run per case, small samples. The held-out set has 6 bugs and 3 clean cases. Final recall there went from 1.5/6 on 0.10.1 to 3/6, with no clean case flagged. The v0.7.1 control scores 2.5/6 and flags 2 of 3 clean cases. On the small-diff set (5 bugs, 3 clean) final recall matches the control at 2/5, and 0 clean cases are flagged against the control's 2 of 3. These runs were measured before the `leo-code-review` change in this release.

## [0.11.0] - 2026-12-12

### Changed

- `leo-gauntlet`: a blank `security-paths` no longer rules out the small path. A small diff still gets the full lanes when it touches auth, session or permission code, an entry point, a query scoped to one tenant, or a dependency manifest or lockfile. Otherwise Security covers it through the inline pass, which now adds `leo-performance-review`'s checks when the Performance lane would run. Listing `security-paths` globs sends even a small edit to them through the full lane, but a diff that misses them and every other Security trigger then skips it.
- `live-fingerprint --field` prints `closed` instead of `run` when the base cannot be read, has no adapter, or is HEAD on an unmerged branch. The lane still runs on every diff, and no diff is small.
- Scored on one project's last 50 merges: 25 met every small-path condition but size, and 16 of those were over 50 lines, so the cap stays. Of the 9 left, none was fixed forward later, and about 5 stay small once the new exclusions apply. One earlier 23-line merge that would also be small was fixed forward: a test helper imported a server-only module.

## [0.10.1] - 2026-12-12

### Fixed

- The gauntlet no longer drops bugs it found. `leo-code-review` defines `medium` by consequence: in some case a user sees a wrong result, data ends up wrong, or a failure or outage is mishandled. `low` is only for wording, style or a missing test. `leo-gauntlet` dismisses a `medium` only when the code shows the failure cannot happen, never lowers a finding's severity, and fixes a confirmed `medium`. In the recall eval (two passes over 12 known bugs), final recall went from 1.5 to 2.5 and false flags from 1/5 to 0/5.

## [0.10.0] - 2026-12-12

### Added

- `leo-untangle-codebase/scripts/outcomes <base-branch> [N]`: over the last N landings (default 50) it counts reverts and fix-forwards, meaning a `fix` commit that changes a line another landing added within the previous 7 days. Each is shown as a count and per 100 landings. `leo-untangle-codebase list` puts the numbers at the top of its list.

### Changed

- `leo-code-review`: a finding that repeats across files is one finding naming the pattern, with every location listed.
- `leo-mode`: when a check is red on the base branch, the first role to find it logs a gate and owns the fix; the others wait for it to land.
- `leo-grilling`: when a change reaches a risk area only through a wide shared path, ask whether the boundary can move so the risky part is smaller.

## [0.9.1] - 2026-12-12

### Fixed

- `check.mjs` counts a description's full text when it is written as a YAML block (`>`, `|`) or continues on indented lines. Before, it read only the first line, so a long block description passed.
- Trigger words the 0.9.0 cuts dropped are back: `leo-diagnosing-bugs` is the first step for any bug, `leo-tdd` names creating or editing a test file, a call-site sweep and a diagnosed bug, and `leo-trust-but-verify` names all three verdicts.
- `leo-finishing-branch` replaces a reused PR's description, so its verdict and `Verified:` line match the pushed tree.
- `leo-gauntlet` says again that stage 4 does not run between fix rounds, and the implementer prompt points to the Dispatch section for the model.

## [0.9.0] - 2026-12-11

### Changed

- SKILL.md text is cut from 36,443 to about 27,200 words with the same rules. Repeated statements, scaffolding ("Announce at start", red-flag and rationalization tables, stop-sign lists) and explanatory prose are removed.
- The subagent-model block lives once, in `leo-setup`, and every other delegating skill carries a one-line pointer. The block gains one sentence: hand a fresh agent what it lacks, not context you already hold. The adapter heading becomes one `**Adapter:**` line.
- `check.mjs` enforces the block's single home and the pointer, the adapter line in every skill that names an adapter field, descriptions of 150 characters or fewer, and SKILL.md under 20,000 bytes, since Claude Code drops the tail of a longer skill after compaction.
- Every description is 150 characters or fewer. `leo-code-review` now says three lenses, and `leo-executing-plans` says it checks each diff.
- `leo-mode`: one Skill notes table replaces the "Under `leo-mode`" notes that lived in 14 skills. Tiers are the gauntlet's. `standing.md` holds only rules the user stated. The final reply inlines only rulings whose cost if wrong matters.
- `leo-trust-but-verify` is the one home of the verdict and the `verify` call; other skills link to it. "Done" for behavior means driven through the verify skill or `leo-live-check`.
- `leo-gauntlet`: the evidence ladder and the four buckets are gone. The verifier's bar is one sentence, and severities and statuses are unchanged.
- `leo-code-review` standalone runs its three lenses itself, or in forks for a large diff, instead of a fresh subagent per lens.
- `leo-brainstorming` asks only when the answer changes what gets built, and states the rest as a proposal the user can correct.
- `leo-verification-skill`: "ready" means usable from an empty data dir; each feature is driven three times before handover; a missing seed fails the journey; a stand-in target lists what stays unverified.
- `leo-tdd` holds the flaky-test rule: never skip, sleep or retry a flaky test until it passes; find the root cause, or delete the test and say why.
- `leo-simplify` gains Repeated work and Wrong altitude rows, and runs the scoped check once after applying its simplifications.
- Small rules: a recurring finding is fixed at its source (`leo-gauntlet`, `leo-receiving-review`); the PR template gains "How to revert" (`leo-writing`); a handoff starts with the date and time and treats every claim as possibly stale (`leo-handoff`); grilling words each question so "yes" accepts the recommendation, and counts as done only when every fact was looked up; a superseded ADR is replaced and deleted, with no Status line (`leo-domain-modeling`); a forced red proves its mutation landed (`leo-diagnosing-bugs`).
- `leo-untangle-codebase`'s decision-log example moves to `DECISION-LOG-EXAMPLE.md`.

### Fixed

- `leo-finishing-branch`: PR creation and push logging can be repeated safely. It checks for an open PR on the branch before creating one, and reports a push only after the forge confirms it. The PR carries `Verified: gauntlet <tree> PROVEN` or `Verified: none`.

## [0.8.0] - 2026-12-10

### Changed

- `leo-gauntlet`: stage 2 runs one Code lane (`leo-code-review`'s bugs, standards and spec lenses in one pass), plus Security and Performance only when the diff touches the adapter's `security-paths` or `performance-paths`. At most 3 reviewers run. A blank `security-paths` runs Security on every diff, and so does any edit under `.agents/` or to an agent-instruction file. The orchestrator runs the Tests check with `base-head`. Fix rounds re-review only the fix diff and never repeat a finding, and `pre-existing` is a report status that never fails the result.
- `leo-gauntlet`: a diff of about 50 lines or fewer that touches no risk, security, migration or agent-instruction path is reviewed inline by the orchestrator, with no lane subagents, and the report records `scale: small`.
- `leo-executing-plans`: no reviewer per task; code review happens once, at the gauntlet. The controller checks each task against its brief and reruns its focused test. At most 3 implementers run at once, each in its own worktree. Fix loops stop at 3 rounds, then rethink; `leo-tdd` and `leo-receiving-review` share the cap. The ownership check uses `git status --ignored`, and briefs forbid `.agents/`. Small tasks are done inline.
- Subagent guidance (the shared block, `leo-mode` Roles, `leo-executing-plans` dispatch): do the work yourself by default, and delegate a whole piece when it pays (parallel work, a wide read, a run that would flood the context). Finished work still gets the gauntlet's independent check.
- `leo-mode`: the diagnosis panel is opt-in. Unattended runs keep their limits in permission settings and have a run budget. A denied action is a gate. Briefs carry the bar rules.
- `leo-code-review`: adds a bugs lens, and reads untracked files.
- `leo-worktrees`: a denied `git worktree add` is a gate, not something to work around.
- `leo-setup`: adds the `security-paths` and `performance-paths` fields, and proposes an allow and deny list for unattended runs.

### Fixed

- `leo-gauntlet`: `gate-check` fails closed. A high or blocker row is open unless its status starts with `fixed`, `wontfix`, `pre-existing` or `judgment call`. It tolerates bold, indentation and a missing trailing pipe. Before, `open (note)`, `**high**`, `still open` and similar rows passed.
- `leo-trust-but-verify`: `verify` runs the base branch's adapter commands. A changed command, `base-branch` or a new adapter prints `adapter changed: needs human sign-off` and turns the security lane on; an unresolved base, or one that resolves to HEAD itself while HEAD is not in the default branch, is flagged rather than trusted. `live-fingerprint --field` reads lane globs from the base, prints `run` in the same cases, reads a comment-only value as blank, and splits an inline comma list.
- `leo-executing-plans`: `task-brief` matches task ids as whole tokens (Task 6 no longer pulls 6b), handles fences correctly, and refuses outside a git repo, as does `plan-workspace`.

### Removed

- `leo-executing-plans`: `task-reviewer-prompt.md`, `re-review-prompt.md` and `scripts/review-package`.

## [0.7.1] - 2026-12-09

### Fixed

- `leo-untangle-codebase`: the end-state proof runs `verify --full`. Since 0.7.0, plain `verify` runs `typecheck-changed`, which covers fewer packages than the full `typecheck` in the step 0 baseline, so the two results could not be compared.

## [0.7.0] - 2026-12-09

### Added

- `leo-trust-but-verify`: `scripts/heavy-lock` runs a command behind a machine-wide lock, so typecheck, test and build from several sessions run one at a time instead of together. `verify`, `base-head` and `commit-proof` use it. A lock wait that times out stops the script with "nothing was proven" instead of counting as a red check.
- `leo-trust-but-verify`: `verify --full` runs the full `typecheck`; `verify --gate` runs the adapter's `gate` with the same transcript.
- `leo-live-check`: `scripts/dev-port` gives each worktree its own dev-server port. A worktree runs at most one leo dev server, its pid is recorded, a rerun reuses it, and it is stopped on pass and on fail. `leo-diagnosing-bugs` starts and stops its server the same way.

### Fixed

- `leo-trust-but-verify`: `verify` now runs `typecheck-changed` when it is set. In 0.6.0 it ran only `typecheck`, so the scoped typecheck never took effect.

### Changed

- The full checks run once per pull request, in `leo-gauntlet`'s final stage, after its auto-fix loop. Fix rounds, `leo-executing-plans`, `leo-resolving-merge-conflicts` and `leo-receiving-review` run scoped checks only. When CI does not run the checks, the final stage runs `verify --full --gate` instead of `verify --full`.
- `leo-finishing-branch`: a passing gauntlet report for the current tree is the proof; it reruns `verify` only when no report exists.
- `leo-worktrees`: no baseline test or typecheck run at setup. Tests already failing on the base show up in the gauntlet's base-head comparison.
- `leo-gauntlet`, `leo-mode`: `base-head` and `commit-proof` run only the changed test files.

## [0.6.0] - 2026-12-09

### Added

- `leo-setup`: optional `typecheck-changed` command, the task runner's `typecheck` limited to packages changed against `base-branch` plus their dependents. Setup also flags a `typecheck` that runs packages in parallel with no cap, since several sessions type-checking at once can exhaust machine memory.

### Changed

- `leo-trust-but-verify`, `leo-simplify`: the integrator proves "Types clean" with `typecheck-changed` when it is set; the full `typecheck` runs once, in `leo-gauntlet`'s final stage.
- `leo-executing-plans`: the full checks run once after the last task, inside `leo-trust-but-verify`, instead of once by hand and again in the verify step.
- `leo-gauntlet`: a lane verifier spawns only for `high` and `blocker` findings; you confirm or dismiss `medium` findings yourself. The second model stays where it earns its cost.

## [0.5.1] - 2026-11-23

### Fixed

- `leo-tdd`: an exception to the Iron Law needs the user's permission again. The 0.5.0 rewrite narrowed that rule to keeping pre-written code, and in a repo with no test runner the skill wrote untested code more often.
- `leo-untangle-codebase`: the finish rule removed in 0.5.0 is back in plain wording, tied to the "You're done when" list.
- `leo-security-review`, `leo-performance-review`: typescript-standards rule IDs are cited only when `rule-id-convention` names that guide.
- `leo-domain-modeling`, `leo-codebase-design`: reference files follow `adr-dir` and `domain-terms` instead of hard-coding the defaults.
- `leo-verification-skill`: says where the generated skill is written.

## [0.5.0] - 2026-11-23

### Changed

- `leo-brainstorming`: `leo-grilling` may run before `leo-writing-plans`, matching `leo-writing-plans` and `leo-grilling`.
- `leo-tdd`: tests or seams named in a plan task count as confirmed seams, so implementer subagents do not wait on a user.
- `leo-executing-plans`: implementers run the package-scoped `test` and `typecheck` before reporting, as `leo-tdd` says.
- `leo-mode`, `leo-executing-plans`: ruling formats drop em dashes (`Ruling: <what>. Why: <why>. Cost if wrong: <cost>.`), per `leo-writing` rule 9.
- `leo-writing`: `wip:` is allowed for a `leo-handoff` pause commit.
- `leo-pr-review`: the correctness axis is named Bugs, so Standards keeps one meaning across review skills.
- `leo-brainstorming`, `leo-tdd`, `leo-diagnosing-bugs`, `leo-untangle-codebase`, `leo-executing-plans`, `leo-code-review`, `leo-gauntlet`: pressure wording, numeric output caps, and narration limits removed; the rules they carried stay.

### Fixed

- `leo-mode`: the Codex adapter no longer invokes it implicitly, matching `disable-model-invocation` on Claude.
- `leo-simplify`, `leo-live-check`: stale integration line and incomplete field list corrected.
- `leo-receiving-review`, `leo-diagnosing-bugs`, `leo-simplify`: same-file contradictions resolved.
- `leo-finishing-branch`: emitted prompts follow `leo-writing` rule 9.

## [0.4.1] - 2026-11-22

### Changed

- `leo-gauntlet`: the mechanical stage is skipped with a suggestion when the adapter names no checks; a configured check that cannot run still fails. This corrects the 0.4.0 behavior, where a missing configuration failed the result.

## [0.4.0] - 2026-11-22

### Changed

- `leo-tdd`: the completion check is every new behavior at a confirmed seam, not every new function. New seam rules: no parameter or export that only a test uses, no mock of an internal module path, and shared test support before a new helper. A test added after the code is proven by mutation.
- `leo-code-review`: a "second home" check searches the whole repository for an existing constant, limit, sentence, type, rule, or helper, and flags a check order or message mapping repeated per route or screen. The orphan check now includes what the change left dead outside the diff. A client import from a package root when a narrow entry exists is a finding.
- `leo-simplify`: check before adding, and a smell row for comments that restate the code.
- `leo-executing-plans`: one read-only cross-task pass over the merged result for duplicates that parallel tasks each wrote, before the final review. Worktree implementers use `git -C <path>` and confirm the top level and branch first.
- `leo-gauntlet`: stage 1b runs the adapter's unused-code, cycle, and copy checks. With no CI, the gauntlet's own run of the local gate is the gate, and the report carries its output.
- `leo-setup`: the adapter gains `unused-code`, `cycles`, `copies`, `gate`, and `ci-runs-checks`.
- `leo-untangle-codebase`: oracles kept with their reference output and re-run at the end, byte-compare equality, a kept-on-purpose list for reviewers, reviewer findings checked against the base, and a read-only `list` mode.
- `leo-trust-but-verify`: equality claims need a byte compare in the evidence, and "CI will check it" is not evidence without working CI.

## [0.3.0] - 2026-11-22

### Added

- `leo-untangle-codebase`: a user-invoked, whole-codebase refactor. It lists every hidden link, needless link, surplus piece, and special case in a decision log under the `plans` path, redesigns from first principles, lands one fix per commit against a recorded baseline, and repeats with subagent sweeps until nothing worth fixing is left. It can also remove comments that restate code and tests that cannot catch a bug, when the user opts in. Adapted from caldoai `untangle-codebase`.
- `check.mjs` requires a `THIRD_PARTY_NOTICES.md` entry for skills adapted from caldoai.

## [0.2.0] - 2026-10-02

### Added

- `leo-mode`: a sticky mode for autonomous runs. It matches the task to a flow, delegates by role across model tiers and vendors, runs a 3-model diagnosis panel for bugs, and asks the user only through batched gates in `gates.md`. It logs decisions in `decisions.tsv` and carries six non-negotiables: build the lever, commit order proves the work, encode repeated lessons, delete before you add, migrate callers then delete, and write per `leo-writing`.
- `leo-writing`: rules for replies, commits, PR descriptions, docs, and code comments, plus 26 numbered patterns to remove. Adapted from pstack `unslop` and `technical-writing`.
- `leo-explain`: how and why questions answered with `file:line` and history, each claim labelled found, inferred, or unknown.
- `leo-verification-skill`: creates or maintains a project-local `verify-<app>` skill with a feature map.
- Review lanes in `leo-gauntlet` stage 2: bugs, standards, spec, security, performance, and tests, each with a cross-vendor verifier for findings at `medium` or above.
- Scripts: `leo-trust-but-verify/scripts/verify`, `leo-gauntlet/scripts/tree-hash`, `live-fingerprint`, and `gate-check`, `leo-mode/scripts/log`, `audit`, `base-head`, and `commit-proof`, and `leo-writing/scripts/prose-lint`.
- Adapter fields `install` and `verify-skill`.
- `check.mjs` fails on hard-coded project commands, a missing or mismatched `agents/openai.yaml`, and a changelog whose top entry does not match the plugin version.
- `scripts/version-check.mjs` fails a PR that changes `plugins/` without a version bump. A release workflow tags each new version on `main` and publishes its changelog entry.
- `leo-handoff` Pause and Pick up sections. `leo-receiving-review` handles CI and review bots after a PR.

### Changed

- 11 skills that stopped for the user mid-flow now turn the question into a gate or a logged ruling under `leo-mode`. Without `leo-mode`, every confirmation stays as it was.
- `leo-tdd`, `leo-executing-plans`, `leo-receiving-review`, `leo-trust-but-verify`, `leo-simplify`, `leo-worktrees`, and `leo-finishing-branch` lose excuse tables, quick references, flowcharts, and examples that restated their rules. Skill markdown went from 5,108 to 4,159 lines.
- `leo-worktrees` installs dependencies with the `install` adapter field instead of hard-coded package-manager commands.
- `find-polluter.sh` takes the adapter's `test` command instead of running `npm test`.
- PR descriptions use Why, Scope, Tradeoffs, Blast radius, and Verification sections, with Conventional Commits titles.

### Removed

- `leo-systematic-debugging`. Its evidence seeds, boundary logging, backward tracing, and 3-failed-fixes rule moved into `leo-diagnosing-bugs`. Rerun `leo-setup` to drop its row from a repo's routing block.
- The unshipped visual companion in `leo-brainstorming`.

## [0.1.0] - 2026-09-28

### Added

- First release: 25 skills from `leo-brainstorming` to `leo-finishing-branch`, configured per repo by `leo-setup` through `.agents/leo.md`.
- `leo-gauntlet` pre-PR gate with a tree-hash report, `leo-pr-review` for CI review on Codex, and `install.sh` for Claude Code, Codex, and Cursor.
- `check.mjs` for roster, attribution, leak, and subagent-rule checks.
