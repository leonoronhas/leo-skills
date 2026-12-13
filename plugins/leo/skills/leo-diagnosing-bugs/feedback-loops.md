# Feedback loop reference

Read this when you build or improve the Phase 1 loop of `leo-diagnosing-bugs`.

## Ways to construct one, in roughly this order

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

## Tighten the loop

Make the loop faster (cache setup, narrow the test scope), sharper (assert on the specific symptom, not "didn't crash") and more deterministic (pin time, seed RNG, isolate filesystem, freeze network). A 30-second flaky loop is barely better than none.

## Non-deterministic bugs

Aim for a higher reproduction rate, not a clean repro. Loop the trigger 100x, parallelise, add stress, narrow timing windows, inject sleeps. A 50%-flake bug is debuggable; at 1%, keep raising the rate.
