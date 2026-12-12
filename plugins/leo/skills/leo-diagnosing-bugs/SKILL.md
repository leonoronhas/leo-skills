---
name: leo-diagnosing-bugs
description: Use before reading or editing any code when a bug, regression, error, crash, failing test, or broken or slow behavior is reported. Ahead of leo-tdd.
---

# Diagnosing Bugs

**Adapted from:** MattPocock `diagnosing-bugs` (MIT, https://github.com/mattpocock/skills) and Superpowers `systematic-debugging` (MIT, https://github.com/obra/superpowers).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Scale each phase to the bug; skip a phase only with a stated reason.

When exploring the codebase, read the file at `domain-terms` (if it exists) and check the records in `adr-dir` for the area you are touching. Run tests, lint, and typecheck with the `test`, `lint`, and `typecheck` commands from `.agents/leo.md`.

## Redact

Before you show any command, output or captured artifact, replace every secret with `<REDACTED>`. Build loops against env vars, so the credential stays in the environment. Captured artifacts carry auth headers: quote only the lines that carry the signal. If the redacted output is not enough to diagnose the bug, say so and ask the user.

## Phase 1: Build a feedback loop

This phase is the skill. A tight pass/fail signal that goes red on this bug is what finds the cause; bisection, hypothesis-testing and instrumentation only consume it. Without one, reading code will not save you. Try several loop types before concluding none works.

### Ways to construct one, in roughly this order

1. **Failing test** at whatever seam reaches the bug (run with the `test` command).
2. **Curl / HTTP script** against a running dev server. Start one the way `leo-live-check` step 3 does (its port from that skill's `scripts/dev-port`, its pid in `dev-server.pid`), and stop it when the loop is built or abandoned.
3. **CLI invocation** with a fixture input, diffing stdout against a known-good snapshot.
4. **Headless browser script** (Playwright / Puppeteer) that drives the UI and asserts on DOM, console and network.
5. **Replay a captured trace.** Save a real request, payload or event log to disk and replay it through the code path in isolation.
6. **Throwaway harness.** A minimal subset of the system (one service, mocked deps) that exercises the bug path with a single call.
7. **Property / fuzz loop.** For "sometimes wrong output", run 1000 random inputs and look for the failure mode.
8. **Bisection harness.** If the bug appeared between two known states (commit, dataset, version), automate "boot at state X, check, repeat" so you can `git bisect run` it.
9. **Differential loop.** Run the same input through old and new version (or two configs) and diff outputs.
10. **Pollution bisection.** A test passes alone but fails in the suite, or the suite leaves a stray file or state: bisect with `scripts/find-polluter.sh` (see `root-cause-tracing.md`).
11. **HITL bash script.** Last resort. If a human must click, drive _them_ with `scripts/hitl-loop.template.sh` so the loop is still structured. Captured output feeds back to you.

### Tighten the loop

Make the loop faster (cache setup, narrow the test scope), sharper (assert on the specific symptom, not "didn't crash") and more deterministic (pin time, seed RNG, isolate filesystem, freeze network). A 30-second flaky loop is barely better than none.

### Non-deterministic bugs

Aim for a higher reproduction rate, not a clean repro. Loop the trigger 100x, parallelise, add stress, narrow timing windows, inject sleeps. A 50%-flake bug is debuggable; at 1%, keep raising the rate.

### When you genuinely cannot build a loop

Stop and say so, listing what you tried. Do not hypothesise without a loop. Ask the user for: (a) access to whatever environment reproduces it, (b) a redacted captured artifact (HAR file, log dump, core dump, screen recording with timestamps), or (c) permission to add temporary production instrumentation.

### Completion criterion: a tight loop that goes red

Phase 1 is done when you can name **one command** (a script path, a test invocation, a curl) that you have **already run at least once** (show the invocation and its output, redacted), and that is:

- [ ] **Red-capable**: it drives the actual bug code path and asserts the **user's exact symptom**, so it goes red on this bug and green once fixed. "Runs without erroring" does not count. When you forced the red by mutating code, prove the mutation landed, as `leo-tdd`'s Verify GREEN describes.
- [ ] **Deterministic**: same verdict every run (flaky bugs: a pinned, high reproduction rate).
- [ ] **Fast**: seconds, not minutes.
- [ ] **Agent-runnable**: it runs unattended; a human joins only via `scripts/hitl-loop.template.sh`.

Reading code to build a theory before this command exists is the failure this skill prevents. No red-capable command, no Phase 2.

## Phase 2: Reproduce + minimise

Run the loop and watch it go red. Confirm it produces the failure the **user** described, not a different failure nearby (wrong bug, wrong fix), across multiple runs or at a high enough rate for non-deterministic bugs. Capture the exact symptom (error message, wrong output, slow timing) so later phases can verify the fix addresses it.

### Minimise

Shrink the repro to the smallest scenario that still goes red. Cut inputs, callers, config, data and steps one at a time, re-running the loop after each cut, and keep only what is load-bearing. The minimal repro becomes the regression test in Phase 5. Done when removing any remaining element makes the loop go green. Do not proceed until you have reproduced and minimised.

## Phase 3: Hypothesise

Seed hypotheses from evidence, not intuition:

- The full error message and stack trace: file paths, line numbers, error codes.
- Recent changes on the paths in play: `git log` and `git diff`, new dependencies, config, environment.
- A working sibling: similar code in this repo that works. List every difference between it and the broken path, however small.

Generate 3-5 ranked hypotheses before testing any, because a single hypothesis anchors on the first plausible idea. Each must be falsifiable: state its prediction.

> Format: "If <X> is the cause, then <changing Y> will make the bug disappear / <changing Z> will make it worse."

A hypothesis without a prediction is a vibe: discard or sharpen it.

Show the ranked list to the user before testing; they may know of a recent deploy or a ruled-out cause. Do not block on it: proceed with your ranking if the user is away.

## Phase 4: Instrument

Each probe maps to a specific prediction from Phase 3. Change one variable at a time.

1. **Debugger / REPL inspection** if the env supports it. One breakpoint beats ten logs.
2. **Targeted logs** at the boundaries that distinguish hypotheses. Do not "log everything and grep".

**Multi-component systems** (CI to build to deploy, API to service to database): in one run, log what enters and leaves each boundary, including configuration and environment. The run shows which component breaks; dig into that one only.

**Deep in the call stack:** trace the bad value backward to where it originates, per `root-cause-tracing.md`.

**Tag every debug log** with a unique prefix, e.g. `[DEBUG-a4f2]`, so cleanup is a single grep.

**Performance regressions:** logs are usually wrong. Establish a baseline measurement first (timing harness, `performance.now()`, profiler, query plan), then bisect. Measure first, fix second.

## Phase 5: Fix + regression test

Hand the fix to `leo-tdd`: the minimised repro is its failing test, and its red-green cycle governs the fix.

Write the regression test before the fix, but only at a **correct seam**: one where the test exercises the real bug pattern as it occurs at the call site. A seam that is too shallow (a single-caller test when the bug needs multiple callers, a unit test that cannot replicate the triggering chain) gives false confidence. If no correct seam exists, that is itself a finding: the architecture is preventing the bug from being locked down. Note it and flag it for the next phase.

With a correct seam, through `leo-tdd`:

1. Turn the minimised repro into a failing test at that seam.
2. Watch it fail.
3. Apply the fix.
4. Watch it pass.
5. Re-run the Phase 1 feedback loop against the original (un-minimised) scenario.

### When the fix does not hold

Return to Phase 3 with the new evidence; do not stack another fix on a failed one. After 3 failed fixes, stop fixing. Each fix exposing a new problem elsewhere means the premise is wrong, not the hypothesis. Write down the assumption the 3 fixes shared, check which components actually hold it, and question that assumption or the design itself. Discuss it with the user before a fourth fix.

### When there is no root cause in the code

If the evidence shows the cause is environmental, timing-dependent or external, record what you investigated, add handling (a retry, a timeout, a clear error), and add logging for the next occurrence. Most "no root cause" findings are an incomplete investigation, so cite the evidence that rules the code out.

## Phase 6: Cleanup

Before declaring done:

- [ ] Original repro no longer reproduces (re-run the Phase 1 loop)
- [ ] Regression test passes (or absence of seam is documented)
- [ ] All `[DEBUG-...]` instrumentation removed (`grep` the prefix)
- [ ] Throwaway prototypes deleted (or moved to a clearly-marked debug location)
- [ ] The hypothesis that turned out correct is stated in the commit / PR message, so the next debugger learns
