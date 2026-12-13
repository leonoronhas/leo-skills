---
name: leo-performance-tuning
description: Measure-first speedup of a running web app or API: builds an A/B benchmark, then keeps only fixes that beat the noise. For /leo-performance-tuning.
disable-model-invocation: true
argument-hint: "[list] [optional route, screen or endpoint to focus on]"
---

# Performance Tuning

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Make a running web app or HTTP API faster by measurement. Build a benchmark you can repeat, record a baseline, then fix the largest costs one change at a time. Keep a change only when alternating runs show it beats the noise. If the user named a route, screen or endpoint, start there.

**Listing only.** With `list` as the first argument, stop after step 3: no code changes, no commits.

A diff review is `leo-performance-review`. A regression with a known start is `leo-diagnosing-bugs`.

**Subagent model:** see `leo-setup` (Subagent model).

## Rules

- Never measure or tune against production: the app, its API, its database, or live vendor keys. If `dev-url` or the environment the server loads looks like production, or you cannot tell, stop and ask.
- Never type a password. Sign-in follows `login`.
- Stop only servers this run started, through `leo-live-check`'s pid file.
- Every number comes from the harness on this machine. A metric the harness cannot capture is unmeasured, never estimated.
- Fixes are performance changes only. Write cleanups you notice into the log as follow-ups; cleanup is `leo-simplify`.

## 0. Set up

1. Work on a branch off `base-branch`, in a worktree through `leo-worktrees` when the tree is not clean. With `list`, stay where you are.
2. Run `test`, `typecheck` and `build`, and save the results as the correctness baseline. A check that was red before you started is yours to explain, not to hide.
3. Open the decision log at `<plans>/performance-tuning-<YYYY-MM-DD>.md`, where `<plans>` is the `plans` path. Every measurement, candidate and verdict goes there, so the run survives compaction. Keep a **tried, did not win** list in it, and read the last run's log first so you do not retry those ideas.

## 1. Harness

If `benchmark-command` is set, run it once and confirm it prints one JSON line of numeric metrics. Otherwise build one:

- **Journeys.** Take them from the `verify-skill` feature map, then `customer-facing`, then the user's focus. A journey is a short user path: open a page, switch a route, open a dialog, save an item. Pick 3 to 5.
- **Web metrics,** through the `verify-skill` driver or the browser tool: compressed bytes received (`rx_bytes`) and sent (`tx_bytes`) as they cross the wire, request count (`requests`), and time from the click to a settled screen (`<journey>_ms`), meaning no request in flight and no layout change for 500 ms. Count renders (`renders`) only where the framework exposes a counter; otherwise list it as unmeasured.
- **API metrics,** over HTTP: compressed response bytes and latency per endpoint the journeys call.
- **Server.** Measure the production build served locally, not the dev server: a dev server compiles on demand and skews both time and bytes. Write how you start it into the log.
- **Shape.** The harness reads the app's URL from `BENCH_URL`, defaulting to `dev-url`. It starts from a cold cache unless a journey is about repeat visits, runs every journey once, and prints one flat JSON object of numbers where lower is better, for example `{"rx_bytes": 48210, "tx_bytes": 3120, "requests": 14, "open_orders_ms": 820}`.
- **Home.** Put it in a tracked folder beside the repo's other dev scripts, write its path in the log, and record its command as `benchmark-command` in `.agents/leo.md`.

The harness drives the app the way a user does. Test-only endpoints do not count.

## 2. Noise check

Run this skill's `scripts/ab-compare <runs> <target> '<cmd>' '<cmd>'` with the same benchmark command on both sides, starting at 5 runs. `<target>` is the metric you expect to move most.

- `verdict: drop` means the harness shows no difference where there is none. Record each metric's `spread` as its noise floor.
- `verdict: keep` means the harness is too noisy to judge a change. Find the cause (a shared server, cold and warm caches mixed, animations, background jobs) and fix it, or raise the runs. After two raises, stop and report which metric is unstable and why you think so.

## 3. Rank

Measure the baseline and list each journey's costs, largest first: bytes, requests and time. Read the code behind the top entries for these causes:

| Cause | Typical fix |
| --- | --- |
| Data sent for UI the user has not opened: closed dialogs and drawers, collapsed panels, full records where a preview would do | Load it when the UI opens; send a preview and fetch detail on demand |
| Fields, translations or history the screen never shows | Send only what the screen uses |
| Polling or refetching while the tab or screen is hidden, or for a closed picker or tab | Pause while hidden; fetch when opened |
| The same request repeated on every view switch | Conditional caching: a freshness window, or an ETag answered with 304 |
| Independent requests awaited one after another | Issue them together |
| A save, create or delete that waits on a full list refetch | Patch the local cache now; refetch in the background |

Write each candidate in the log with its journey, the metric it should move, and the evidence. With `list`, stop here and hand over the log.

## 4. Fix loop

Take candidates largest first, one at a time:

1. Make the change through `leo-tdd`, so a test pins behavior before the code moves. Commit it on its own.
2. Serve the last kept commit and the candidate side by side: two worktrees, each with its production build on its own port from `leo-live-check`'s `scripts/dev-port`. Run `scripts/ab-compare <runs> <target> 'BENCH_URL=<kept url> <benchmark-command>' 'BENCH_URL=<candidate url> <benchmark-command>'` with the noise check's runs.
3. On `verdict: keep`, keep the commit and put the medians in its message, for example `perf(orders): load order detail on open (open_orders_ms 1840 → 620, 5 runs)`.
4. On `verdict: drop`, revert the commit and add the candidate and its numbers to **tried, did not win**.
5. When a kept change alters what the user sees, such as a dialog that now loads on open, drive that journey through `leo-live-check`. A broken test or live check turns a keep into a drop.

Ask before a candidate that changes an interface other repos or services consume. Run `leo-grilling` first for one that touches a `Risk areas` entry. Batch into one question the candidates that change what the user sees in a way they may not want, such as a new loading state.

## 5. Stop

Stop when the top three remaining candidates all drop, or none remain.

## 6. Finish

Write a before and after table per journey and metric into the log and the PR description: baseline median, final median, runs and noise floor. Mark unmeasured metrics. Then run `leo-gauntlet` and `leo-finishing-branch`.
