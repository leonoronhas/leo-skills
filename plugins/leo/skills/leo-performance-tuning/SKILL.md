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

**Listing only.** With `list` as the first argument, run steps 0 to 3 and the teardown, and commit nothing. App code does not change; the harness, the `benchmark-command` line and the log stay uncommitted for the user to keep or discard.

A diff review is `leo-performance-review`. A regression with a known start is `leo-diagnosing-bugs`.

**Subagent model:** see `leo-setup` (Subagent model).

## Rules

- Never measure or tune against production: the app, its API, its database, or live vendor keys. If the URL or the environment the server loads looks like production, or you cannot tell, stop and ask.
- Never type a password. Sign-in follows `login`. The harness signs in once and saves its session (browser storage state) for every run, in a file under `$(git rev-parse --git-common-dir)`: every worktree of the repo can read it there, and git never tracks it. Never commit, print or log that file; the teardown deletes it.
- Start each server you need as a background task, on a port from `leo-live-check`'s `scripts/dev-port` or one beside it, and write its pid to a file under `$(git rev-parse --git-dir)`. Stop only the pids in those files.
- Every number comes from the harness on this machine. A metric the harness cannot capture is unmeasured, never estimated. A metric built from request data rather than read off the wire, such as `tx_bytes` from the URL, headers and body, counts as measured; name the method in the log.
- Fixes are performance changes only. Write cleanups you notice into the log as follow-ups; cleanup is `leo-simplify`.

## 0. Set up

1. Work on a branch off `base-branch`, in a worktree through `leo-worktrees` when the tree is not clean. With `list`, stay where you are.
2. Run `install`. Without `list`, run `test`, `typecheck` and `build` before writing any harness, and save the results as the correctness baseline. A check that was red before you started is yours to explain, not to hide.
3. Open the decision log at `<plans>/performance-tuning-<YYYY-MM-DD>.md`, where `<plans>` is the `plans` path. Every measurement, candidate and verdict goes there, so the run survives compaction. Keep a **tried, did not win** list in it, and read the last run's log first so you do not retry those ideas.

## 1. Harness

If `benchmark-command` is set, serve, seed and sign in as the last run's log says, run `export BENCH_URL=<url>; <benchmark-command>` once, and confirm it prints one JSON line of numeric metrics, with the `rx_bytes`, `tx_bytes` and `requests` totals for a web app. Otherwise build one. If the repo already has a benchmark or end-to-end flows, wrap or reuse them so they print the shape below; do not build a second one beside them.

- **Journeys.** Take them from the `verify-skill` feature map, then `customer-facing`, then the user's focus, then the repo's end-to-end or benchmark flows; with none of those, ask. A journey is a short user path: open a page, switch a route, open a dialog, save an item. Pick 3 to 5.
- **Driver.** The harness is a script that drives a headless browser (Playwright or the repo's own browser tests), because `ab-compare` runs it on its own many times. The agent's browser tool cannot be that command.
- **Web metrics.** Per journey: bytes received as they cross the wire (`<journey>_rx_bytes`), bytes sent (`<journey>_tx_bytes`), request count (`<journey>_requests`), and time from the action to the journey's own result on screen, such as the saved item or the dialog's content (`<journey>_ms`). Before the next journey the harness waits until the screen settles: no request in flight and no DOM mutation for 500 ms, watched with a `MutationObserver`. A background request therefore counts in bytes but not in `_ms`. Print the totals too (`rx_bytes`, `tx_bytes`, `requests`). Count renders only where the framework exposes a counter, and confirm it reads above 0 once; a counter that reads 0 is unmeasured.
- **API metrics.** Only when the app has an HTTP API the journeys call: compressed response bytes and latency per endpoint. Requests for server components and server actions count inside the journeys.
- **Per-request detail.** Write each request's URL, kind and wire bytes to stderr, so step 3 can see which request costs what. `ab-compare` shows stderr only for a failed run.
- **Server.** Measure the production build served locally, not the dev server: a dev server compiles on demand and skews both time and bytes. Write how you start it into the log.
- **Shape.** The harness reads the app's URL from `BENCH_URL`, which is required. It starts from a cold cache unless a journey is about repeat visits, runs every journey once, and prints one flat JSON object whose values are integers or plain decimals, where lower is better.
- **One run, many times.** Seeding, server start and sign-in happen outside the command, once, and the log says how. Browser storage keeps local storage per origin, and a port is part of the origin, so sign in once per served port. A journey that does not reach its signed-in screen fails the run with a non-zero exit. A journey that changes data gets fresh state on every run. An input that varies per run must not repeat every second run, since `ab-compare` alternates A and B; cycle through three or more values.
- **Typecheck.** When the harness lands in a folder `typecheck` covers, typecheck it once it exists.
- **Home.** Put it in a tracked folder beside the repo's other dev scripts and write its path in the log. Record the bare command, run from the repo root, as `benchmark-command` in `.agents/leo.md`; how to serve the app goes in the log, not the field.

The harness drives the app the way a user does. Test-only endpoints do not count. Never send its stderr to `/dev/null` in the command; a failed run then shows no cause.

## 2. Noise check

Run this skill's `scripts/ab-compare <runs> <target> '<cmd>' '<cmd>'` with the same command on both sides, `export BENCH_URL=<url>; <benchmark-command>`, starting at 5 runs. Any metric works as `<target>`, since the verdict is not read here.

- `moved: none` means the harness shows no difference where there is none. Each metric's `floor` is its noise floor: the larger of its spread and 1% of its median.
- A metric named after `moved:` is noise past its floor. Find the cause (a shared server, cold and warm caches mixed, animations, background jobs) and fix it, or raise the runs.
- A metric whose spread is over a quarter of its median cannot be a fix's target. Usually that is a time; judge a candidate on its bytes or requests instead, or raise the runs.
- After two raises, stop and report which metric is unstable and why you think so.

## 3. Rank

The noise check's A medians are the baseline. List each journey's costs, largest first: bytes, requests and time. Read the code behind the top entries, with the per-request detail, for these causes:

| Cause | Typical fix |
| --- | --- |
| Data sent for UI the user has not opened: closed dialogs and drawers, collapsed panels, full records where a preview would do | Load it when the UI opens; send a preview and fetch detail on demand |
| Fields, translations or history the screen never shows | Send only what the screen uses |
| Polling or refetching while the tab or screen is hidden, or for a closed picker or tab | Pause while hidden; fetch when opened |
| The same request repeated on every view switch | Conditional caching: a freshness window, or an ETag answered with 304 |
| Independent requests awaited one after another | Issue them together |
| A save, create or delete that waits on a full list refetch | Patch the local cache now; refetch in the background |

Write each candidate in the log with its journey, the metric it should move, every metric it may raise on purpose (step 4.2 says which), and the evidence. With `list`, go to the teardown and hand over the log.

## 4. Fix loop

Take candidates largest first, one at a time:

1. Make the change through `leo-tdd`, so a test pins behavior before the code moves. Commit it on its own.
2. Serve the last kept commit and the candidate side by side: two worktrees, each with its production build on its own port. Run `scripts/ab-compare <runs> <target> 'export BENCH_URL=<kept url>; <benchmark-command>' 'export BENCH_URL=<candidate url>; <benchmark-command>'` with the noise check's runs. When the fix trades a cost on purpose, put `--may-rise <metric>,...` first, naming only metrics the log lists for this candidate, and only when the output has the `rx_bytes` total. A load moved to when the UI opens may raise that journey's bytes and requests, and the `requests` and `tx_bytes` totals. A conditional request may raise `tx_bytes` for its headers, in its journey and in the total. Name a `_ms` metric only when the user approved the slower step through the question below. Never name `rx_bytes`: the received total must not rise past its floor, so the bytes a fix moves cannot grow.
3. On `verdict: keep`, keep the commit and put the medians in its message, the target's and each `--may-rise` metric's, for example `perf(orders): load order detail on open (open_orders_rx_bytes 493120 → 41870, open_detail_rx_bytes 0 → 452000, 5 runs)`.
4. On `verdict: drop`, revert the commit and add the candidate and its numbers to **tried, did not win**.
5. When a kept change alters what the user sees, such as a dialog that now loads on open, drive that journey through `leo-live-check`. A broken test or live check turns a keep into a drop.

Ask before a candidate that changes an interface other repos or services consume. Run `leo-grilling` first for one that touches a `Risk areas` entry. Batch into one question the candidates that change what the user sees in a way they may not want, such as a new loading state.

## 5. Stop

Stop when the top three remaining candidates all drop, or none remain.

## 6. Teardown

On every path, `list` included, and after a failure: stop the servers in your pid files, delete the saved sign-in session, remove the data you seeded, and release any lock you took. Note in the log anything that stays, such as messages a local mail catcher received.

## 7. Finish

Write a before and after table per journey and metric into the log and the PR description: baseline median, final median, runs and noise floor. Mark unmeasured metrics. Then run `leo-gauntlet` and `leo-finishing-branch`.
