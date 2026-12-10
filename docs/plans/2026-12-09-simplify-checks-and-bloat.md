# Simplify Checks and Bloat Implementation Plan

> **For agentic workers:** Implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the checks the leo skills run stop exhausting machine memory, and cut the suite from 33k to about 15k SKILL.md words, without losing the evidence gate.

**Architecture:** Four phases, each its own PR and release. Heavy checks (typecheck, test, build) run once per PR at the gauntlet's final stage, one at a time machine-wide behind a portable lock. Review fan-out shrinks to one combined reviewer plus path-triggered lanes. Shared prose lives in one place. Evals before and after prove nothing regressed.

**Tech Stack:** bash scripts under `plugins/leo/skills/*/scripts/`, Node `node:test` in `tests/*.test.mjs`, `scripts/check.mjs`.

**Check command (every task, before commit):**
`node scripts/check.mjs && node --test 'tests/*.test.mjs' 'ci/pr-review/*.test.mjs' && shellcheck install.sh plugins/leo/skills/*/scripts/*`

**Rules for the whole plan:** each phase bumps `plugins/leo/.claude-plugin/plugin.json` and adds a top `CHANGELOG.md` entry (AGENTS.md: behavior changes are a minor bump, so 0.7.0, 0.8.0, 0.9.0; Phase 3 also changes `check.mjs` rules, so 0.9.0). Run `node scripts/version-check.mjs origin/main` before each PR. Tests for scripts are written first and seen red. Scripts must run on macOS and Linux: no `flock`, no GNU-only flags (neither `flock` nor `shellcheck` is guaranteed on a Mac).

## Audit corrections (checked against v0.6.0)

All line references in the brief held, with these notes:
- The `verify` bug is real: `plugins/leo/skills/leo-trust-but-verify/scripts/verify:39` loops `typecheck lint test build` only.
- leo-worktrees :104-110 is two things: install (:104) and Step 3 baseline `test` + `typecheck` (:108-110). Only the baseline goes.
- The README stale line is `README.md:83` (verifier at `medium`).
- "read `.agents/leo.md` first" appears in 27 skills; the subagent-model block in 15. Both counts confirmed.
- `leo-mode`'s "known-red baseline" (leo-worktrees :110) depends on the baseline being run. Task 5 replaces it with the base-head comparison in the gauntlet Tests check, so nothing is lost.
- No `docs/` or `.agents/leo.md` exists in this repo; this plan is saved under `docs/plans/` by instruction.

---

## Phase 0: Baseline (before any skill edit)

### Task 0: Record the before numbers
**Files:** none; the numbers go in the final PR description.
Parallel with: nothing; run first. Touches no file.
- [x] Word counts: `wc -w plugins/leo/skills/*/SKILL.md | tail -1` (expect 33375) and `wc -w plugins/leo/skills/*/* 2>/dev/null | tail -1`.
- [x] Description lengths: `for f in plugins/leo/skills/*/SKILL.md; do awk '/^description:/{print length($0)-13, FILENAME}' $f; done | sort -rn | head -5` (expect max about 341).
- [x] Trigger eval on v0.6.0: `node scripts/build-evals.mjs && claude plugin eval plugins/leo --ablation none --threshold 0.6 -j 4 --scaffold --allow-tools Edit Write --no-publish --max-cost-usd 15`. Save `plugins/leo/evals/results/` to `$TMPDIR/eval-before/` (the directory is gitignored).
- [ ] Run `/doctor prompt-audit` in a session with the plugin installed; save the output next to the eval. (Not run in Phase 1: `prompt-audit` exists only inside an interactive `/doctor` session, and `claude doctor` has no such option. Run it by hand before Phase 4.)
Save these four outputs; Phase 4 compares against them.

---

## Phase 1: Memory (release 0.7.0)

### Task 1: `heavy-lock` script
**Files:** Create `plugins/leo/skills/leo-trust-but-verify/scripts/heavy-lock`, `tests/heavy-lock.test.mjs`.
Parallel with: nothing; Tasks 2-4 depend on it.

Behavior: `heavy-lock CMD [ARGS...]` runs the command while holding a machine-wide lock, then releases it and exits with the command's code.
- Lock dir: `${LEO_LOCK_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/leo}/heavy.lock`, taken with `mkdir` (atomic, portable). Inside it, a `pid` file with the holder's pid.
- Wait: poll every 2 s, print `waiting for heavy check held by pid N` once. Give up after `LEO_LOCK_TIMEOUT` seconds (default 1800) with exit 3.
- Stale rule: if `pid` is missing for more than 5 s, or `kill -0 <pid>` fails, take the lock over: `mv` the dir to a unique name, `rm -rf` it, then retry `mkdir`.
- Re-entrant: when `LEO_HEAVY_LOCK_HELD=1` is set, run the command directly (verify calling a lock-holding gate must not deadlock). The script exports it for the child.
- Release on EXIT, INT, TERM via trap.

- [x] **Step 1: Write failing tests** in `tests/heavy-lock.test.mjs` using `LEO_LOCK_DIR` set to a temp dir (copy the `sh`/`run` helpers from `tests/scripts.test.mjs`; do not invent new ones):
  1. runs the command and returns its exit code (`false` returns 1).
  2. two concurrent runs of `sleep 1; echo <name> >> log` never overlap: start two with `spawn`, assert the log shows `start a, end a, start b, end b` order (each command writes start/end lines).
  3. a lock dir whose `pid` is a dead pid (spawn and wait a short-lived process, use its pid) is taken over and the command runs.
  4. `LEO_LOCK_TIMEOUT=2` with a live holder (this test process's pid in `pid`) exits 3.
  5. with `LEO_HEAVY_LOCK_HELD=1` and a live foreign lock present, the command still runs.
  6. the lock dir is gone after the command exits, including after a command that fails.
- [x] **Step 2:** `node --test tests/heavy-lock.test.mjs`. Expected: FAIL, script missing.
- [x] **Step 3:** Write the script (`#!/usr/bin/env bash`, `set -uo pipefail`, executable bit set with `chmod +x`).
- [x] **Step 4:** Rerun the test file. Expected: PASS. Then `shellcheck plugins/leo/skills/leo-trust-but-verify/scripts/heavy-lock`.
- [x] **Step 5:** Commit `feat(verify): heavy-lock, a machine-wide one-at-a-time lock`.

Placement note: it lives in `leo-trust-but-verify/scripts` because `verify` is its main user; `leo-mode` scripts call it by the sibling path `$here/../../leo-trust-but-verify/scripts/heavy-lock`. `tests/install.test.mjs` already covers installs; add one assertion there that the sibling path exists after install if install copies skills individually.

### Task 2: `verify` honors `typecheck-changed`, adds `--full`, takes the lock
**Files:** Modify `plugins/leo/skills/leo-trust-but-verify/scripts/verify` (loop at :39; add `--gate` mode), `tests/scripts.test.mjs` (verify tests at :50-90; this task owns edits to that file in Phase 1).
Parallel with: Tasks 3, 4 (different files) after Task 1.
- [x] **Step 1: Failing tests:** (a) adapter with `typecheck-changed: echo changed` and `typecheck: echo full` ; the default run prints and logs `changed`, never `full`; (b) same adapter with `--full` runs `full`; (c) adapter with only `typecheck` runs it either way; (d) `verify --gate` runs the adapter's `gate` command instead of the four checks, through `heavy-lock`, and writes the same transcript (with a `gate: echo ok` adapter it passes; with `gate: false` it fails); (e) with no `gate` set, `--gate` fails with a message, since nothing was proven; (f) verify runs its commands through `heavy-lock` (set `LEO_LOCK_DIR` to a temp dir holding a live foreign lock plus `LEO_LOCK_TIMEOUT=2`; expect exit 3 from the wait, shown as FAIL).
- [x] **Step 2:** `node --test tests/scripts.test.mjs`. Expected: FAIL on the new tests.
- [x] **Step 3:** Add `--gate`: it runs the adapter's `gate` through `heavy-lock` and skips the loop. (Decision: `verify --gate`, not a bare `heavy-lock <gate>`, so the gate gets the same transcript and "nothing proven" failure as every other check.) In the loop, choose the typecheck command: `--full` or blank `typecheck-changed` uses `typecheck`, otherwise `typecheck-changed`; wrap each `bash -c "$cmd"` as `"$here/heavy-lock" bash -c "$cmd"`. Print which was used in the transcript header (`## typecheck (changed)`).
- [x] **Step 4:** Rerun; PASS. Shellcheck the script.
- [x] **Step 5:** Commit `fix(verify): typecheck-changed takes effect; --full for the final stage; lock`.

### Task 3: `base-head` takes the lock
**Files:** Modify `plugins/leo/skills/leo-mode/scripts/base-head`, `tests/base-head.test.mjs` (create; move nothing from `scripts.test.mjs`).
Parallel with: Tasks 2, 4 after Task 1.
- [x] **Step 1: Failing test:** with a live foreign lock in `LEO_LOCK_DIR` and `LEO_LOCK_TIMEOUT=2`, base-head exits non-zero with "waiting" in output; with the lock free it runs both legs as before (reuse the repo-fixture pattern from the existing base-head test in `tests/scripts.test.mjs`; import its helpers rather than copy, or copy the two helpers if they are not exported).
- [x] **Step 2:** Run; FAIL.
- [x] **Step 3:** Run each of the two `bash -c "$cmd"` legs (:49 and the head leg) through `heavy-lock`. Hold the lock per leg, not across both, so a waiting session is not blocked for twice as long.
- [x] **Step 4:** Run; PASS; shellcheck.
- [x] **Step 5:** Commit `fix(mode): base-head runs its legs under the heavy lock`.

### Task 4: `commit-proof` takes the lock
**Files:** Modify `plugins/leo/skills/leo-mode/scripts/commit-proof`, `tests/commit-proof.test.mjs` (create).
Parallel with: Tasks 2, 3 after Task 1.
- [x] Same shape as Task 3: failing test with a live foreign lock, then wrap the per-commit `bash -c "$cmd"` in `heavy-lock`; the lock is taken and released per commit.
- [x] Commit `fix(mode): commit-proof runs each commit under the heavy lock`.

### Task 5: Full checks run once per PR (skill text)
**Files (all Modify, SKILL.md only):**
- `plugins/leo/skills/leo-executing-plans/SKILL.md:178`: stage 4 runs `scripts/verify` without `--full` (typecheck-changed, lint, test, build as set). Say implementers and the orchestrator stop at scoped checks; the full typecheck belongs to the gauntlet.
- `plugins/leo/skills/leo-gauntlet/SKILL.md:39`: stage 4 passes `--full` and is the only full run. `:49`: when `ci-runs-checks` is `no`, stage 4 runs `scripts/verify --full --gate` (the adapter's `gate`, under the lock) instead of plain `verify`, not in addition; the report records which ran. `:110-114`: fix rounds rerun only the scoped `test` for the touched package; they do not rerun stage 4 after each round. Stage 4 runs once, after the last round.
- `plugins/leo/skills/leo-gauntlet/SKILL.md:66` (Tests row): base-head runs only the changed test files, with the test command narrowed to them.
- `plugins/leo/skills/leo-finishing-branch/SKILL.md:32`: replace "earlier green run does not count" with: run `scripts/gate-check`; a report for the current tree hash is the proof, no rerun. Run `verify` only when no report exists for this tree.
- `plugins/leo/skills/leo-worktrees/SKILL.md:108-110`: Step 3 deleted; setup is install (and build only when the adapter says tests need it). Failing tests are discovered by the gauntlet's base-head comparison.
- `plugins/leo/skills/leo-mode/SKILL.md`: remove the known-red-baseline recording tied to worktrees Step 3 (grep `known-red`); say commit-proof's command is the changed tests only.
- `plugins/leo/skills/leo-resolving-merge-conflicts/SKILL.md:24` and `plugins/leo/skills/leo-receiving-review/SKILL.md:102`: scoped `test` for the affected package, `typecheck-changed` when set; no full runs.
- `plugins/leo/skills/leo-setup/SKILL.md:24`: keep the typecheck-changed row; add that `verify`, `base-head` and `commit-proof` serialize heavy checks machine-wide.
Parallel with: Tasks 2-4 for file edits (disjoint files), but merge after them. Tasks 5 and 6 touch different files and can run together.
- [x] Edit each file; then `git grep -n "full" -- plugins/leo/skills/{leo-gauntlet,leo-finishing-branch,leo-executing-plans}/SKILL.md` and confirm every remaining mention of a full check is the gauntlet's stage 4 or `gate`.
- [x] Check command. Commit `fix(skills): full checks run once per PR, at the gauntlet's final stage`.

### Task 6: Dev servers: one per worktree, always stopped
**Files:** Create `plugins/leo/skills/leo-live-check/scripts/dev-port`, `tests/dev-port.test.mjs`. Modify `plugins/leo/skills/leo-live-check/SKILL.md:29-34`, `plugins/leo/skills/leo-diagnosing-bugs/SKILL.md:33`.
Parallel with: Task 5 (disjoint files).
- [x] **Step 1: Failing tests:** `dev-port` prints a number 20000-29999 derived from `cksum` of the worktree top-level path; same path gives the same port; two different temp git repos give different ports (compare on two fixed path strings to avoid a flaky collision).
- [x] **Step 2:** Run; FAIL.
- [x] **Step 3:** Write `dev-port` (`printf %s "$(git rev-parse --show-toplevel)" | cksum | awk '{print 20000 + $1 % 10000}'`).
- [x] **Step 4:** Run; PASS; shellcheck.
- [x] **Step 5:** Edit live-check step 3: start the server with `PORT=$(dev-port)` and the `dev-url` host's port replaced by it; record the pid in `$(git rev-parse --git-dir)/leo-dev.pid`; a rerun reuses a live pid instead of restarting; step 7 always stops a server the run started, on pass or fail. The per-worktree port plus one server per worktree is the cap; say so in one sentence. Edit diagnosing-bugs :33: start the dev server the same way and stop it when the loop is built or abandoned.
- [x] Commit `fix(live-check): per-worktree dev port, one server, always stopped`.

### Task 7: Release 0.7.0
**Files:** Modify `plugins/leo/.claude-plugin/plugin.json` (0.6.0 to 0.7.0), `CHANGELOG.md` (top entry), `README.md` (one line on the lock, and fix `:83` here only if Phase 3 has not started).
Depends on Tasks 1-6.
- [x] Check command plus `node scripts/version-check.mjs origin/main`. Open PR; CI is the gate.
- [ ] Memory test for the phase: see Task 18. (Deferred: Task 18 runs after Phase 2 at the earliest.)

---

## Phase 2: Fan-out (release 0.8.0)

### Task 8: executing-plans drops per-task review; cap of 3 implementers
**Files:** Modify `plugins/leo/skills/leo-executing-plans/SKILL.md` (:83 parallel rule, :112 reviewer step, :135-162 re-review loop). Delete `plugins/leo/skills/leo-executing-plans/task-reviewer-prompt.md`, `plugins/leo/skills/leo-executing-plans/re-review-prompt.md`. Delete `plugins/leo/skills/leo-executing-plans/scripts/review-package` only if `git grep review-package` shows no remaining user after the edit; delete its tests in `tests/scripts.test.mjs` with it. Modify `plugins/leo/skills/leo-executing-plans/implementer-prompt.md` (remove references to the reviewer).
Parallel with: Task 9, 10 (disjoint skills). Task 8 and Phase 3's executing-plans trim touch the same file: do Phase 3 after this merges.
- [ ] Decision 1: review happens once, at the gauntlet. The implementer's own scoped checks and the orchestrator reading the diff stay.
- [ ] :83: at most 3 implementers in flight; the rest queue.
- [ ] `git grep -n "task-reviewer\|re-review\|task reviewer" -- plugins README.md tests` returns nothing.
- [ ] Check command. Commit `feat(executing-plans): no per-task reviewer; cap parallel implementers at 3`.

### Task 9: gauntlet: one combined reviewer, path-triggered lanes
**Files:** Modify `plugins/leo/skills/leo-gauntlet/SKILL.md` (:37 stage 2, :53-66 lanes), `plugins/leo/skills/leo-setup/SKILL.md` (template section near `customer-facing`, plus one inspection-table line so setup suggests paths from the repo's auth, webhook and query directories without guessing), `plugins/leo/skills/leo-gauntlet/scripts/live-fingerprint` and its test in `tests/scripts.test.mjs` if glob matching must be shared (add a `--field NAME` option, test first: a diff touching a `security-paths` glob prints a changed fingerprint; blank field prints "run"). Modify `plugins/leo/skills/leo-gauntlet/scripts/gate-check` and its test only if the report format names lanes (read it first; change nothing otherwise).
Parallel with: Tasks 8, 10.
- [ ] Decision 2: one reviewer covers bugs, standards and spec (the existing `leo-code-review` skill is the instruction). Security and Performance lanes run only when the diff touches paths the adapter names. `leo-setup` records `Risk areas` as names only (no paths), so they cannot drive this; add two optional adapter fields, `security-paths` and `performance-paths` (glob lists, like `customer-facing`, which `live-fingerprint` already reads: reuse its glob-matching code). The gauntlet hard-codes no path (AGENTS.md rule). A blank field means the lane runs. The orchestrator runs the Tests check itself via `base-head`; it is no longer a subagent lane. The verifier runs only for `high` or `blocker` findings (replaces the `medium` threshold).
- [ ] Failing test first for the field handling (above), then the skill text; setup's template and the gauntlet must name the same two field names (`git grep -n "security-paths"` shows both).
- [ ] Max subagents in stage 2 is 3 (combined, security, performance). Lanes never run builds or tests; only the orchestrator's stage 4 does.
- [ ] Commit `feat(gauntlet): one combined reviewer; security and performance on matching paths only`.

### Task 10: leo-mode diagnosis panel is opt-in
**Files:** Modify `plugins/leo/skills/leo-mode/SKILL.md:170-171`.
Parallel with: Tasks 8, 9.
- [ ] Default: one diagnostician (the main thread). The A/B/C panel runs only when the user asks for it or after two failed single attempts, each in its own worktree, with the worktree and branch cleaned afterward.
- [ ] Commit `feat(mode): diagnosis panel is opt-in`.

### Task 11: Release 0.8.0
**Files:** `plugin.json`, `CHANGELOG.md`.
Depends on Tasks 8-10. Trigger eval is not required (no description change); run it anyway at Phase 4.
- [ ] Check command, version-check, PR.

---

## Phase 3: Words (release 0.9.0; target SKILL.md total about 15k words)

Tasks 12-17 touch mostly different skills and can run in parallel if each owns its files; the exceptions are listed. Run Task 12 first because it changes `check.mjs`, which every later task must pass.

### Task 12: One home for each shared block
**Files:** Modify `scripts/check.mjs` (subagent-model check at :116, :151; add a check for the adapter line), `tests/check.test.mjs`, `AGENTS.md`, and each SKILL.md carrying the block (15) or "Read `.agents/leo.md` first" (27).
- [ ] Design: the subagent-model rule becomes one sentence per skill that delegates, `Subagent model: see leo-setup (Subagent model).`, with the full text once in `leo-setup/SKILL.md`. `check.mjs` verifies the single full copy and the pointer in each delegating skill; `AGENTS.md` keeps the canonical text for `check.mjs`. Same for "read `.agents/leo.md` first": the routing block in `leo-setup` and the repo template state it once; skills keep a pointer only where they use a field. Remove the line from skills that never read a field.
- [ ] **Failing test first** in `tests/check.test.mjs`: a skill whose pointer is missing fails; a skill with an altered full copy fails; a skill with only the pointer passes. Run, see red, then change `check.mjs`.
- [ ] Expected saving: about 800 words of the block, about 400 of adapter lines.
- [ ] Commit `refactor: shared blocks live once; check.mjs enforces the pointer`.

### Task 13: Descriptions of 150 characters or fewer
**Files:** Modify the `description:` frontmatter of every SKILL.md over 150 characters (list from Task 0), `plugins/leo/skills/leo-setup/SKILL.md` routing block if it repeats descriptions, `tests/check.test.mjs` (add a length check to `check.mjs`: error over 150).
Runs after Task 12 merges (both touch check.mjs).
- [ ] Failing test: a fixture skill with a 151-char description fails `check.mjs`.
- [ ] Each description: when to use it, one clause, no "MUST". Keep the trigger words from `evals/triggers.json`.
- [ ] Rerun the trigger eval (command in Task 0); it must score no lower than the saved baseline, `bare` and `routed` arms both. A drop means the description lost a trigger word: restore it.
- [ ] Commit `refactor: descriptions at 150 characters or fewer`.

### Task 14: Cut scaffolding, one skill per commit
**Files, each its own commit, each safe to run in parallel (disjoint files):**
- `plugins/leo/skills/leo-tdd/SKILL.md:176-191` stop signs.
- `plugins/leo/skills/leo-grilling/SKILL.md:97-105` red flags.
- `plugins/leo/skills/leo-trust-but-verify/SKILL.md:53-68` common-claims table (keep the verdict spine and the typecheck-changed sentence).
- `plugins/leo/skills/leo-gauntlet/SKILL.md:51-90` evidence ladder and buckets. Keep: lane list, the finding format, the report header `gate-check` parses (read `scripts/gate-check` first; do not change what it parses).
- "Announce at start" lines in every skill that has one.
- Boosters: `git grep -nE "\b(MUST|NEVER|ALWAYS|IMPORTANT|CRITICAL)\b" -- plugins/leo/skills/*/SKILL.md` has 100+ hits (executing-plans 20, tdd 14, setup 12, trust-but-verify 11, gauntlet 11, mode 10). Rewrite each as a plain sentence that says when it applies and why; drop it where the rule is already stated once. Exception: quoted text from a user-facing template and `check.mjs` leak patterns.
- [ ] Per file: apply the cut, rerun the check command, and read the result once for a rule that now says nothing about when it applies.
- [ ] Final measure: `git grep -cE "\b(MUST|NEVER|ALWAYS|IMPORTANT|CRITICAL)\b"` total below 30, each remaining one with its reason in the same sentence.

### Task 15: Merge trust-but-verify, leo-verification-skill and the gauntlet's verdict section
What to merge and why: `leo-trust-but-verify` and the gauntlet's verdict section both define the PROVEN / NOT YET / CAN'T PROVE spine, and the same `verify` call is described three times (gauntlet stage 4, executing-plans :178, finishing-branch :32). Keep `leo-trust-but-verify` as the only home of the spine and the `verify` call; the gauntlet and the others link to it in one sentence. Do NOT merge `leo-verification-skill`: it builds a repo's verify skill (different job, different trigger), so it only loses its copy of the spine.
**Files:** Modify `plugins/leo/skills/leo-trust-but-verify/SKILL.md`, `plugins/leo/skills/leo-gauntlet/SKILL.md`, `plugins/leo/skills/leo-executing-plans/SKILL.md`, `plugins/leo/skills/leo-finishing-branch/SKILL.md`, `plugins/leo/skills/leo-verification-skill/SKILL.md`. Also dedupe "an agent report is not evidence" (5 places: keep one in trust-but-verify) and "do not dispatch subagents" (3 prompt templates: one sentence in the implementer prompt only).
Depends on Task 14's trust-but-verify and gauntlet edits (same files); run after them.
- [ ] If any skill is removed or renamed, update `README.md`, `AGENTS.md` table, `evals/triggers.json` and run `node scripts/build-evals.mjs`.
- [ ] Merge holds only if `gate-check` and the trigger eval still pass; otherwise revert this task alone.

### Task 16: leo-mode notes in 14 skills, and the largest skills
**Files:** the "under `leo-mode`" sentences in 14 skills (`git grep -ln "leo-mode" plugins/leo/skills/*/SKILL.md`); then trim executing-plans (3457 words; do after Task 8), mode (2312), untangle (2100), diagnosing-bugs (1853), tdd (1790), security-review (1718), writing (1634).
- [ ] Mode-specific behavior lives in `leo-mode/SKILL.md` as a table (skill, what changes); skills drop their notes unless the note changes what the skill does for a normal user.
- [ ] Per large skill: remove restated rules and repeated tier definitions (gauntlet :53-57 vs mode :134-141: keep the gauntlet's, mode points to it). Target: each under 1500 words.
- [ ] After each: `wc -w` the file and write the number in the commit message.

### Task 17: README and release 0.9.0
**Files:** `README.md:83` (verifiers run at `high` or above; one combined review lane plus path-triggered security and performance; Tests run by the orchestrator), `README.md` skill table if skills changed, `plugin.json`, `CHANGELOG.md`.
Depends on Tasks 12-16.
- [ ] `wc -w plugins/leo/skills/*/SKILL.md | tail -1` is about 15000 (acceptable range 13000-17000; below 13000 check for lost rules).
- [ ] Check command, version-check, PR.

---

## Phase 4: Proof

### Task 18: Memory and run-count proof on one real DigiKnock PR
Needs a DigiKnock branch ready for the gauntlet (`/Users/leosantos/Git/digiknock`, use a worktree, not the main checkout). Run once on v0.6.0 skills and once on the new release, on the same diff.
- [ ] Count full runs: wrap the adapter's `typecheck` and `test` commands in a logging shim (a temp script that appends the command and cwd to `$TMPDIR/runs.log` then execs the real command); set the shim paths in a copy of `.agents/leo.md` only for the measurement. Count lines after the gauntlet: `grep -c typecheck $TMPDIR/runs.log`, `grep -c test $TMPDIR/runs.log`. Expected before: about 5 typecheck/test pairs; after: 1 full typecheck, 1 full test, plus scoped runs.
- [ ] Peak memory, machine-wide, for the whole gauntlet run (the old flow's cost is concurrency, which a single-process number misses): start a sampler before the run and stop it after: `(while :; do date +%s; vm_stat | awk '/Pages free|Pages active|Pages wired|Pages occupied by compressor/'; memory_pressure | grep 'free percentage'; sleep 3; done) > $TMPDIR/mem-<old|new>.log &` (kill it when the gauntlet ends). Peak used memory = the minimum "System-wide memory free percentage" in the log, and active+wired+compressor pages at that sample times the page size (`pagesize`). Report the minimum free percentage, peak used GB and swap growth (`sysctl vm.swapusage` before and after) for old and new.
- [ ] Single-command numbers only: `/usr/bin/time -l pnpm typecheck 2>&1 | grep "maximum resident"` for one full typecheck and for one `typecheck-changed`.
- [ ] Concurrency: start two sessions' `heavy-lock pnpm typecheck` at once; confirm via `ps` that only one `tsc` tree runs at a time.
- [ ] Put the numbers in the PR description of the last phase.

### Task 19: Eval after
- [ ] Rerun the trigger eval and `/doctor prompt-audit` on the final release; compare with the Task 0 outputs: trigger pass rate not lower on either arm; prompt-audit finding count lower; word totals from Task 0 vs now.
- [ ] If trigger pass rate drops, find the skill by failing row in `plugins/leo/evals/results/` and restore its trigger words (Task 13) or its removed rule (Tasks 14-16) before releasing.

---

## Order and parallelism summary

- Task 0 first, alone.
- Phase 1: Task 1 alone; then Tasks 2, 3, 4, 5, 6 in parallel (all disjoint files; Task 2 owns `tests/scripts.test.mjs` edits, Tasks 3, 4, 6 use new test files); then Task 7.
- Phase 2: Tasks 8, 9, 10 in parallel (disjoint skills); then Task 11.
- Phase 3: Task 12, then Task 13; Task 14 (per-skill commits in parallel) can run alongside Task 13 except where they share a file; Task 15 after Task 14; Task 16's size trims after Tasks 8 and 15; Task 17 last.
- Phase 4: Tasks 18 and 19 after each release (Task 18 after Phase 2 at the earliest, once more at the end).
- Same-file collisions to avoid: `leo-gauntlet/SKILL.md` (Tasks 5, 9, 14, 15, 16), `leo-executing-plans/SKILL.md` (Tasks 5, 8, 15, 16), `leo-trust-but-verify/SKILL.md` (14, 15), `scripts/check.mjs` (12, 13), `leo-mode/SKILL.md` (5, 10, 16), `leo-setup/SKILL.md` (5, 9, 12). Phases land in order, so these only collide inside a phase; within Phase 3 follow the order above.
- Every writer uses its own git worktree and removes it and its branch after merge.
