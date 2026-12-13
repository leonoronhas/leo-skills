# leo-performance-tuning design

Date: 2026-12-12. Status: approved; amended 2026-12-13 after the DigiKnock proof run (floor, `moved:` line, harness rules) and the gauntlet review (`--may-rise`). Where this spec and the skill's SKILL.md or `ab-compare` differ, those are current.

## Goal

Add a user-invoked skill that makes a running web app or HTTP API faster by measurement. It builds a repeatable benchmark, records a baseline, then fixes the largest costs one change at a time. It keeps a change only when alternating A/B runs show a win larger than the noise.

The skill counts wire bytes received and sent, request count, and the time from a click to a settled screen. Render counts are measured only where the framework exposes them.

## Why a new skill

- `leo-performance-review` reviews a diff and counts "only what the diff adds or worsens". Tuning a whole app does not fit that contract.
- No skill builds a benchmark. `leo-diagnosing-bugs` asks for a baseline only for regressions, and the `leo-gauntlet` Performance lane asks for "a measurement" that nothing produces.
- The split matches an existing pair: `leo-simplify` works on a diff, and `leo-untangle-codebase` works on the whole codebase and is user-invoked only.

The idea came from a prompt someone shared on X with no license. The skill reuses its ideas only, written fresh, and carries `**Original.**`. Its anecdote numbers do not appear anywhere in the skill.

## Decisions

| Decision | Choice |
|---|---|
| What a run ends with | A branch of kept fixes and a before and after table (measure and fix loop) |
| Apps covered in v1 | Web apps through the browser and HTTP APIs. Mobile is measured only through an existing `verify-skill`, and is otherwise listed as unmeasured |
| Shape | One new skill plus one new adapter field (approach A) |
| Invocation | `disable-model-invocation: true`, so it never competes with `leo-diagnosing-bugs` for "slow behavior" |
| Keep rule | Alternating runs; the median beats the baseline by more than its floor, the larger of the baseline's spread and 1% of its median |

Rejected approaches:

- A separate `leo-benchmark` skill for the harness plus a tuning skill. It adds a second skill and an AGENTS.md row that drift apart, for reuse nothing needs yet.
- A whole-app mode inside `leo-performance-review`. It breaks that skill's diff-only contract and the gauntlet lane built on it.

## Components and files

### New: `plugins/leo/skills/leo-performance-tuning/`

- `SKILL.md` with `name: leo-performance-tuning`, `disable-model-invocation: true`, and `argument-hint: "[list] [optional route, screen or endpoint to focus on]"`. It carries `**Original.**`, the Adapter line, and the one-line subagent-model pointer to `leo-setup`. With `list` as the first argument, the run stops after step 3 and changes no code.
- `scripts/ab-compare`, a bash script (see "ab-compare interface").

### Changed: `leo-setup/SKILL.md`

- The template gains `- benchmark-command:` under `## Stack`, after `index-check-command`. It runs the harness once and prints one JSON line of numeric metrics. When it is blank, `leo-performance-tuning` builds a harness on its first run and records the command here.
- The inspection table row that names "budget and index-check scripts" also names benchmark scripts.

### Changed: `leo-performance-review/SKILL.md`

Four checks, each worded so a diff can show it:

- **Unopened UI.** Data sent for UI the user has not opened: closed dialogs and drawers, collapsed panels, full detail where a preview would do, unused fields, and unused translations.
- **Hidden polling.** Polling that keeps running while the tab or screen is hidden, and fetches for closed pickers or tabs.
- **Serial waterfalls.** Independent requests awaited one after another.
- **Blocking mutations.** A save, create, or delete that waits on a full list refetch before the UI updates. The fix patches the local cache now and refetches in the background, which keeps the existing check that a cache write after a mutation invalidates derived queries.

### Changed: `leo-gauntlet/SKILL.md`

The Performance lane's measurement list adds `benchmark-command`.

### Bookkeeping

- AGENTS.md "Which skill when" table: `User invokes /leo-performance-tuning to measure and speed up an app` maps to `leo-performance-tuning`.
- README.md Build row adds `leo-performance-tuning`.
- `plugins/leo/.claude-plugin/plugin.json` version goes to `0.13.0` (`main` reached 0.12.0 first), with a matching top entry in CHANGELOG.md.
- No trigger eval: the skill is user-invoked and the `leo-setup` routing block does not change.

## The run

### 0. Set up

1. Read `.agents/leo.md`. Work on a branch off `base-branch`, in a worktree through `leo-worktrees` when the tree is not clean.
2. Run `test`, `typecheck`, and `build` and save the results as the correctness baseline.
3. Open the decision log at `<plans>/performance-tuning-<YYYY-MM-DD>.md`. It holds every measurement, candidate, and verdict, plus a "tried, did not win" list so a later run does not retry the same idea.

### 1. Harness

If `benchmark-command` is set, run it once and confirm it prints valid metrics. Otherwise build a harness:

- Journeys come from the `verify-skill` feature map, then `customer-facing`, then the user's focus argument. A journey is a short user path, such as open a page, switch a route, open a dialog, or save an item.
- Web metrics come through the `verify-skill` driver or the browser tool: compressed bytes received and sent, request count, time from click to settled screen per route switch, and render counts where the framework exposes them.
- API metrics come over HTTP: compressed response bytes and latency per endpoint in the journey.
- The harness lives in a tracked folder named in the decision log, and prints one JSON line per run. Record its command as `benchmark-command`.

### 2. Noise check

Run `ab-compare` with the baseline as both A and B. It passes on `moved: none`; the verdict is not read here, because identical sides almost always print `drop`. A metric named after `moved:` is noise: raise the run count or fix the cause (cold caches, a shared server, animations) and run it again. A metric whose spread is over a quarter of its median cannot be a fix's target. Each metric's floor here is its noise floor, reported in the final table.

### 3. Rank

Measure the baseline and list costs per journey, largest first. Read the code behind the top entries for known causes: data for unopened UI, unused fields, hidden polling, duplicate fetches, serial waterfalls, and saves that wait on a list refetch. With `list`, stop here and hand over the log.

### 4. Fix loop

For one candidate at a time:

1. Make the change through `leo-tdd`, so a test pins behavior before the code moves.
2. Run `ab-compare` with the base as A and the candidate as B.
3. On `keep`, commit with the numbers in the message. The keep rule is the one in "ab-compare interface".
4. On `drop`, revert and log the candidate with its numbers.
5. When a kept change alters what the user sees, such as a dialog that now loads on open, drive that journey through `leo-live-check` before the commit.

### 5. Stop

Stop when the top three remaining candidates all drop, or no candidates remain.

### 6. Finish

Write a before and after table per journey and metric into the log and the PR description, with the run count and noise floor beside each delta. Then run `leo-gauntlet` and `leo-finishing-branch`.

## Rules and failure handling

### Safety

- Never measure or tune against production: the app, its API, its database, or live vendor keys. Use the `leo-live-check` rule: if `dev-url` or the loaded environment looks like production, or you cannot tell, stop and ask.
- Never type a password. Sign-in follows `login`.
- Stop only servers this run started, through the `leo-live-check` pid file.

### Numbers

- A metric the harness cannot capture is listed as unmeasured, never estimated.
- Every number in the log and the PR comes from this harness on this machine.

### Failures

- The harness will not run (no dev server, no sign-in): fix it or report the exact blocker. Change no code without a baseline.
- The noise check still names a metric after `moved:` after raising the run count twice: stop and report the unstable metric and its suspected cause.
- A kept change breaks a test or the live check: treat it as a drop, revert it, and log the reason.
- A candidate changes an interface other repos or services consume: write it in the log with a recommendation and ask before doing it. A candidate that touches a `Risk areas` entry goes through `leo-grilling` first.
- A candidate changes what the user sees in a way they may not want, such as a new loading state: batch these into one question to the user.

### Scope

Fixes are performance changes only. Cleanups noticed along the way go in the log as follow-ups. `leo-simplify` owns cleanup.

## ab-compare interface

```
ab-compare [--may-rise <metric>,...] <runs> <target-metric> '<cmd-a>' '<cmd-b>'
```

- Runs `cmd-a` and `cmd-b` alternately, A then B, `runs` times each. Each run prints one JSON line of numeric metrics.
- Lower is better for every metric. Spread is the range (max minus min) of the A runs for that metric in this call.
- A metric's floor is the larger of its spread and 1% of median A, so a metric with zero spread, such as a byte count, does not veto a win over a change of a few bytes.
- Prints one line per metric with median A, median B, spread, delta and floor, then `moved:` with every metric whose delta is past its floor in either direction (or `none`), then `verdict: keep` or `verdict: drop`. Keep means the target's median B is below median A by more than its floor, and no other metric's median B is above median A by more than its floor, except metrics named in `--may-rise <metric>,...`: the ones a fix moves cost into, such as a dialog that now loads its data when it opens. A drop names the target or the metric that got worse.
- Exit codes: 0 for keep, 1 for drop, 2 for a usage or run error.
- A command that exits non-zero or prints a line that is not JSON exits 2 with the run number and that command's output. A metric present on one side only exits 2.

## Testing

`tests/ab-compare.test.mjs`, run with `node --test` and `tests/fixtures.mjs`, using fake commands that print controlled values:

- Identical A and B print `drop` (the noise check case).
- A target improvement well past the spread prints `keep`.
- A change inside 1% of the median is not a move, even with zero spread, and a target gain that small is a `drop`.
- `moved:` lists every metric past its floor in either direction, and prints `none` for identical sides.
- A target win with another metric worse past its spread prints `drop` and names that metric.
- Runs alternate A, B, A, B, checked through a log the fake commands append to.
- A command that exits non-zero, or prints text that is not JSON, exits 2 with the run number and output.
- A metric missing from one side exits 2.
- `--may-rise` lets the metrics it names rise and still keep; a metric it does not name still vetoes.
- A `--may-rise` name missing from the output exits 2.

Repo checks: `node scripts/check.mjs`, `node scripts/version-check.mjs main`, and the full pre-commit line in AGENTS.md, including `shellcheck` on the new script.

Proof the skill works: one real `/leo-performance-tuning list` run on one of the user's web apps with a dev server. The plan's results record the decision log path and the noise check numbers. The app is chosen when the plan is written.

## Out of scope

- Native mobile measurement recipes beyond an existing `verify-skill`.
- Running the benchmark in CI.
- Changes to `leo-diagnosing-bugs`; it keeps "slow behavior" as its trigger.
