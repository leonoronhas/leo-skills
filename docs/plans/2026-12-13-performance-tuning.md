# leo-performance-tuning Implementation Plan

> **For agentic workers:** Implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `leo-performance-tuning`, a user-invoked skill that speeds up a running web app or HTTP API by measurement, with its `ab-compare` script, a `benchmark-command` adapter field, and four new checks in `leo-performance-review`.

**Architecture:** One new skill directory with a bash `scripts/ab-compare` that decides keep or drop from alternating runs, so the noise rule is mechanical. The skill reads `benchmark-command` from `.agents/leo.md` and builds a harness when the field is blank. `leo-performance-review` gains the checks a diff can show, and `leo-gauntlet` accepts the benchmark as a measurement.

**Tech Stack:** bash and awk under `plugins/leo/skills/*/scripts/` (macOS bash 3.2 and Linux, no GNU-only flags, no `jq`), Node `node:test` in `tests/*.test.mjs` with `tests/fixtures.mjs`, `scripts/check.mjs`.

**Spec:** `docs/specs/2026-12-12-performance-tuning-design.md`.

**Check command (every task, before commit):**
`node scripts/check.mjs && node --test 'tests/*.test.mjs' 'ci/pr-review/*.test.mjs' && shellcheck install.sh plugins/leo/skills/*/scripts/*`

**Branch:** `claude/performance-tuning` off `main`, in a worktree through `leo-worktrees`.

---

### Task 1: Commit the spec and plan

**Files:**
- Add: `docs/specs/2026-12-12-performance-tuning-design.md`
- Add: `docs/plans/2026-12-13-performance-tuning.md`

- [ ] **Step 1: Commit**

```bash
git add docs/specs/2026-12-12-performance-tuning-design.md docs/plans/2026-12-13-performance-tuning.md
git commit -m "docs(spec): leo-performance-tuning design and plan"
```

### Task 2: `ab-compare` script

**Files:**
- Create: `plugins/leo/skills/leo-performance-tuning/scripts/ab-compare` (mode 755)
- Test: `tests/ab-compare.test.mjs`

- [ ] **Step 1: Write the failing tests**

`tests/ab-compare.test.mjs`:

```js
// ab-compare: alternating A/B runs decide keep or drop, so the noise rule is not a judgment call.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { run, write } from './fixtures.mjs'

const json = (o) => JSON.stringify(o)
const compare = (args) => run(tmpdir(), 'leo-performance-tuning', 'ab-compare', args)
const fresh = () => mkdtempSync(join(tmpdir(), 'leo-ab-'))

// A fake benchmark that prints lines[n - 1] on its nth run and logs its name to <dir>/order.
function fake(dir, name, lines, exit = 0) {
    write(dir, `${name}.lines`, `${lines.join('\n')}\n`)
    write(
        dir,
        name,
        [
            'n=$(cat "$0.n" 2>/dev/null || echo 0)',
            'n=$((n + 1))',
            'echo "$n" >"$0.n"',
            `echo ${name} >>'${join(dir, 'order')}'`,
            'sed -n "${n}p" "$0.lines"',
            `exit ${exit}`,
        ].join('\n') + '\n',
    )
    return `bash '${join(dir, name)}'`
}

test('identical A and B is a drop, as the noise check needs', () => {
    const dir = fresh()
    const line = json({ ms: 100, bytes: 1000 })
    const r = compare(['3', 'ms', fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop/)
    assert.match(r.out, /ms median_a=100 median_b=100 spread=0 delta=0/)
})

test('a target win past the spread is a keep', () => {
    const dir = fresh()
    const a = [json({ ms: 100, bytes: 1000 }), json({ ms: 110, bytes: 1000 }), json({ ms: 105, bytes: 1000 })]
    const b = [json({ ms: 50, bytes: 1000 }), json({ ms: 55, bytes: 1000 }), json({ ms: 52, bytes: 1000 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /ms median_a=105 median_b=52 spread=10 delta=-53/)
    assert.match(r.out, /verdict: keep ms/)
})

test('a target win inside the spread is a drop', () => {
    const dir = fresh()
    const a = [json({ ms: 100 }), json({ ms: 140 }), json({ ms: 120 })]
    const b = [json({ ms: 110 }), json({ ms: 115 }), json({ ms: 100 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop \(ms did not beat its spread\)/)
})

test('a target win that makes another metric worse past its spread is a drop naming it', () => {
    const dir = fresh()
    const a = [json({ ms: 100, bytes: 1000 }), json({ ms: 100, bytes: 1000 }), json({ ms: 100, bytes: 1000 })]
    const b = [json({ ms: 50, bytes: 1200 }), json({ ms: 50, bytes: 1200 }), json({ ms: 50, bytes: 1200 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop \(bytes worse by 200, spread 0\)/)
})

test('runs alternate A, B, A, B', () => {
    const dir = fresh()
    const line = json({ ms: 1 })
    compare(['3', 'ms', fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(readFileSync(join(dir, 'order'), 'utf8'), 'a\nb\na\nb\na\nb\n')
})

test('a command that fails exits 2 with the run number and its output', () => {
    const dir = fresh()
    const line = json({ ms: 1 })
    const r = compare(['3', 'ms', fake(dir, 'a', ['boom'], 3), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /run 1 \(a\) failed/)
    assert.match(r.out, /boom/)
})

test('a last line that is not a flat JSON object of numbers exits 2', () => {
    const line = json({ ms: 1 })
    for (const bad of ['ready', json({ ms: 'fast' }), '{}']) {
        const dir = fresh()
        const r = compare(['3', 'ms', fake(dir, 'a', [bad, bad, bad]), fake(dir, 'b', [line, line, line])])
        assert.equal(r.code, 2, `${bad}: ${r.out}`)
        assert.match(r.out, /run 1 \(a\) printed no metrics line/)
    }
})

test('a metric on one side only exits 2', () => {
    const dir = fresh()
    const a = json({ ms: 1, bytes: 1 })
    const b = json({ ms: 1 })
    const r = compare(['3', 'ms', fake(dir, 'a', [a, a, a]), fake(dir, 'b', [b, b, b])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /metric bytes missing from some runs/)
})

test('a target missing from the output exits 2', () => {
    const dir = fresh()
    const line = json({ ms: 1 })
    const r = compare(['3', 'nope', fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /target metric nope not in output/)
})

test('fewer than 3 runs, or the wrong argument count, exits 2', () => {
    assert.equal(compare(['2', 'ms', 'true', 'true']).code, 2)
    assert.equal(compare(['x', 'ms', 'true', 'true']).code, 2)
    assert.equal(compare(['3', 'ms', 'true']).code, 2)
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/ab-compare.test.mjs`
Expected: FAIL. Every test fails because `bash` cannot open `plugins/leo/skills/leo-performance-tuning/scripts/ab-compare`.

- [ ] **Step 3: Write the script**

`plugins/leo/skills/leo-performance-tuning/scripts/ab-compare`, then `chmod 755` it:

```bash
#!/usr/bin/env bash
# Usage: ab-compare <runs> <target-metric> '<cmd-a>' '<cmd-b>'
#
# Runs cmd-a and cmd-b alternately (A, B, A, B, ...), <runs> times each. The
# last non-empty stdout line of each run is one flat JSON object of numbers;
# lower is better for every metric. Per metric it prints the medians, the
# spread (max minus min of the A runs) and the delta (median B minus median A).
# keep: the target's median B is below median A by more than its spread, and
# no other metric's median B is above median A by more than its spread.
# Exit: 0 keep, 1 drop, 2 usage or run error.
set -euo pipefail

(($# == 4)) || { echo "usage: ab-compare <runs> <target-metric> <cmd-a> <cmd-b>" >&2; exit 2; }
runs=$1 target=$2 cmd_a=$3 cmd_b=$4
if ! [[ $runs =~ ^[1-9][0-9]*$ ]] || ((runs < 3)); then
    echo "ab-compare: runs must be a whole number of at least 3" >&2
    exit 2
fi

data=$(mktemp) out=$(mktemp) err=$(mktemp)
trap 'rm -f "$data" "$out" "$err"' EXIT

# Appends "<side> <metric> <value>" lines for one run, or exits 2.
measure() {
    local side=$1 cmd=$2 i=$3 line
    if ! bash -c "$cmd" >"$out" 2>"$err"; then
        echo "ab-compare: run $i ($side) failed: $cmd" >&2
        cat "$out" "$err" >&2
        exit 2
    fi
    line=$(awk 'NF { last = $0 } END { print last }' "$out")
    if ! printf '%s\n' "$line" | awk -v side="$side" '
        {
            s = $0
            if (s !~ /^[ \t]*[{].*[}][ \t]*$/) exit 1
            sub(/^[ \t]*[{]/, "", s)
            sub(/[}][ \t]*$/, "", s)
            n = split(s, parts, ",")
            if (n == 0) exit 1
            for (k = 1; k <= n; k++) {
                p = parts[k]
                if (p !~ /^[ \t]*"[A-Za-z0-9_.-]+"[ \t]*:[ \t]*-?[0-9]+([.][0-9]+)?[ \t]*$/) exit 1
                name = p
                sub(/^[ \t]*"/, "", name)
                sub(/".*/, "", name)
                val = p
                sub(/^[^:]*:[ \t]*/, "", val)
                sub(/[ \t]*$/, "", val)
                print side, name, val
            }
        }' >>"$data"; then
        echo "ab-compare: run $i ($side) printed no metrics line: $cmd" >&2
        cat "$out" >&2
        exit 2
    fi
}

for ((i = 1; i <= runs; i++)); do
    measure a "$cmd_a" "$i"
    measure b "$cmd_b" "$i"
done

awk -v runs="$runs" -v target="$target" '
    { count[$1, $2]++; v[$1, $2, count[$1, $2]] = $3 + 0; seen[$2] = 1 }
    function median(side, name,    n, i, j, t, a) {
        n = count[side, name]
        for (i = 1; i <= n; i++) a[i] = v[side, name, i]
        for (i = 2; i <= n; i++) {
            t = a[i]
            for (j = i - 1; j >= 1 && a[j] > t; j--) a[j + 1] = a[j]
            a[j + 1] = t
        }
        return n % 2 ? a[(n + 1) / 2] : (a[n / 2] + a[n / 2 + 1]) / 2
    }
    function spread(name,    i, lo, hi, x) {
        lo = hi = v["a", name, 1]
        for (i = 2; i <= count["a", name]; i++) {
            x = v["a", name, i]
            if (x < lo) lo = x
            if (x > hi) hi = x
        }
        return hi - lo
    }
    END {
        if (!(target in seen)) { print "ab-compare: target metric " target " not in output" > "/dev/stderr"; exit 2 }
        for (name in seen) {
            if (count["a", name] != runs || count["b", name] != runs) {
                print "ab-compare: metric " name " missing from some runs" > "/dev/stderr"
                exit 2
            }
        }
        reason = ""
        for (name in seen) {
            ma = median("a", name); mb = median("b", name); sp = spread(name); d = mb - ma
            printf "%s median_a=%.10g median_b=%.10g spread=%.10g delta=%.10g\n", name, ma, mb, sp, d | "sort"
            if (name == target) {
                if (!(-d > sp)) reason = reason (reason == "" ? "" : "; ") target " did not beat its spread"
            } else if (d > sp) {
                reason = reason (reason == "" ? "" : "; ") sprintf("%s worse by %.10g, spread %.10g", name, d, sp)
            }
        }
        close("sort")
        if (reason == "") { print "verdict: keep " target; exit 0 }
        print "verdict: drop (" reason ")"
        exit 1
    }' "$data"
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/ab-compare.test.mjs`
Expected: PASS, 10 tests.

Run: `shellcheck plugins/leo/skills/leo-performance-tuning/scripts/ab-compare`
Expected: no output.

- [ ] **Step 5: Stage, do not commit**

`check.mjs` fails on a skill directory with no `SKILL.md` or roster entry, so Task 5 commits the script with the skill.

```bash
git add tests/ab-compare.test.mjs plugins/leo/skills/leo-performance-tuning/scripts/ab-compare
```

### Task 3: Four checks in `leo-performance-review`

**Files:**
- Modify: `plugins/leo/skills/leo-performance-review/SKILL.md`, a new section between `### Caching` and `### Missing indexes`

The description does not change, so no trigger eval is needed.

- [ ] **Step 1: Insert the section**

Insert directly above `### Missing indexes`:

```markdown
### Requests and payloads

- [ ] Data sent for UI the user has not opened: a closed dialog or drawer, a collapsed panel, unused fields or translations, or full records where the screen shows a preview. Load it when the UI opens, or send a preview and fetch detail on demand
- [ ] Polling or refetching that keeps running while the tab or screen is hidden, and fetches for a closed picker or tab
- [ ] Independent requests awaited one after another where they could be issued together
- [ ] A save, create or delete that blocks the UI until a full list refetch returns, where patching the local cache and refetching in the background would do; the derived queries are still invalidated, per Caching

```

- [ ] **Step 2: Run the repo check**

Run: `node scripts/check.mjs --only leo-performance-review`
Expected: `ok: leo-performance-review`

- [ ] **Step 3: Commit**

```bash
git add plugins/leo/skills/leo-performance-review/SKILL.md
git commit -m "feat(performance-review): check payloads for unopened UI, hidden polling, waterfalls and blocking saves"
```

### Task 4: `benchmark-command` field and gauntlet lane

**Files:**
- Modify: `plugins/leo/skills/leo-setup/SKILL.md:30` and the template's `## Stack` block (after `- index-check-command:`, line 200)
- Modify: `plugins/leo/skills/leo-gauntlet/SKILL.md:57`

- [ ] **Step 1: Edit `leo-setup`**

Line 30, replace `budget and index-check scripts` with `budget, index-check and benchmark scripts`.

In the template, after `- index-check-command:` add:

```markdown
- benchmark-command:
```

- [ ] **Step 2: Edit `leo-gauntlet`**

Line 57, replace ``A measurement: query count, `index-check-command`, `bundle-budget-command`, or timing`` with ``A measurement: query count, `index-check-command`, `bundle-budget-command`, `benchmark-command`, or timing``.

- [ ] **Step 3: Run the repo check**

Run: `node scripts/check.mjs --only leo-setup && node scripts/check.mjs --only leo-gauntlet`
Expected: `ok: leo-setup` then `ok: leo-gauntlet`

- [ ] **Step 4: Commit**

```bash
git add plugins/leo/skills/leo-setup/SKILL.md plugins/leo/skills/leo-gauntlet/SKILL.md
git commit -m "feat(setup): add benchmark-command; the gauntlet Performance lane accepts it"
```

### Task 5: The skill, roster, routing table and release

**Files:**
- Create: `plugins/leo/skills/leo-performance-tuning/SKILL.md`
- Create: `plugins/leo/skills/leo-performance-tuning/agents/openai.yaml`
- Modify: `README.md` roster Build row
- Modify: `AGENTS.md` "Which skill when" table, after the `leo-untangle-codebase` row
- Modify: `plugins/leo/.claude-plugin/plugin.json` (`0.11.0` to `0.12.0`)
- Modify: `CHANGELOG.md` (new top entry)

- [ ] **Step 1: Write `SKILL.md`**

````markdown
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
````

- [ ] **Step 2: Write `agents/openai.yaml`**

```yaml
interface:
    display_name: 'Leo Performance Tuning'
    short_description: 'Measure-first app speedup: benchmark, rank, fix, keep only real wins'
    default_prompt: 'Apply $leo-performance-tuning to this task.'
policy:
    allow_implicit_invocation: false
```

- [ ] **Step 3: Roster and routing table**

`README.md` Build row becomes:

```markdown
| Build | `leo-executing-plans`, `leo-tdd`, `leo-diagnosing-bugs`, `leo-simplify`, `leo-untangle-codebase`, `leo-performance-tuning`, `leo-worktrees`, `leo-resolving-merge-conflicts` |
```

`AGENTS.md`, after the `leo-untangle-codebase` row:

```markdown
| User invokes `/leo-performance-tuning` to measure and speed up a running app | `leo-performance-tuning` |
```

- [ ] **Step 4: Version and CHANGELOG**

In `plugins/leo/.claude-plugin/plugin.json`, set `"version": "0.12.0"`. Add above `## [0.11.0] - 2026-12-12` in `CHANGELOG.md`:

```markdown
## [0.12.0] - 2026-12-13

### Added

- `leo-performance-tuning`, run with `/leo-performance-tuning`: makes a running web app or HTTP API faster by measurement. It builds a benchmark of wire bytes, request count and screen-switch time, checks the benchmark against itself for noise, ranks costs, then keeps a fix only when alternating runs show it beats the noise. `list` stops after ranking.
- `leo-performance-tuning/scripts/ab-compare <runs> <target> <cmd-a> <cmd-b>`: runs both commands alternately and prints medians, spread, delta and a `keep` or `drop` verdict.
- `benchmark-command` under `## Stack` in the `.agents/leo.md` template.

### Changed

- `leo-performance-review`: a Requests and payloads section checks data sent for unopened UI, polling while hidden, serial waterfalls, and saves that block on a list refetch.
- `leo-gauntlet`: the Performance lane accepts `benchmark-command` as its measurement.
```

- [ ] **Step 5: Run the full check**

Run: `node scripts/check.mjs && node --test 'tests/*.test.mjs' 'ci/pr-review/*.test.mjs' && shellcheck install.sh plugins/leo/skills/*/scripts/*`
Expected: `ok: all skills`, every test passing, no shellcheck output.

Run: `node scripts/version-check.mjs origin/main`
Expected: exit 0.

Run: `wc -c plugins/leo/skills/leo-performance-tuning/SKILL.md plugins/leo/skills/leo-performance-review/SKILL.md`
Expected: each under 20000.

Run: `bash plugins/leo/skills/leo-writing/scripts/prose-lint plugins/leo/skills/leo-performance-tuning/SKILL.md`
Expected: no output, exit 0.

- [ ] **Step 6: Commit**

```bash
git add plugins/leo/skills/leo-performance-tuning tests/ab-compare.test.mjs README.md AGENTS.md CHANGELOG.md plugins/leo/.claude-plugin/plugin.json
git commit -m "feat(performance-tuning): add measure-first app speedup skill with ab-compare (0.12.0)"
```

### Task 6: Proof run on DigiKnock

A skill that never ran is a draft. This run is read-only for DigiKnock code: `list` changes no code and commits nothing. It writes the decision log to DigiKnock's `plans` path (`.agents/plans/`), and may add a harness script and a `benchmark-command` line to `/Users/leosantos/Git/digiknock/.agents/leo.md`, all left uncommitted for the user to keep or discard.

- [ ] **Step 1: Load the skill from the worktree**

Leo skills are linked one directory at a time from `~/.claude/skills/` to the main checkout, so the new skill is not visible until it is linked. Link it to the worktree for this run:

```bash
ln -s "$(git rev-parse --show-toplevel)/plugins/leo/skills/leo-performance-tuning" ~/.claude/skills/leo-performance-tuning
```

- [ ] **Step 2: Run it**

Start a new Claude Code session in `/Users/leosantos/Git/digiknock` (the skill list loads at session start), in a worktree, not the main checkout. DigiKnock's `dev-url` is blank, so the skill asks for the URL; the user gives it there. Run `/leo-performance-tuning list`.

Expected:
- The noise check prints `verdict: drop` and a `spread` per metric.
- The decision log exists under `.agents/plans/performance-tuning-<date>.md` with a ranked candidate list, each candidate naming a journey, a metric and evidence.
- No DigiKnock source file changed: `git -C <digiknock worktree> status --short` lists only the log, the harness, and `.agents/leo.md`.

- [ ] **Step 3: Record the result**

Append to this task: the log path, the `ab-compare` noise check output, the top three candidates, and anything the skill got wrong. Fix skill text that misled the run, rerun the full check from Task 5 Step 5, and commit with `fix(performance-tuning): <what the run exposed>`.

- [ ] **Step 4: Repoint the link after merge**

After the PR merges, point the link at the main checkout:

```bash
ln -sfn /Users/leosantos/Git/leo-skills/plugins/leo/skills/leo-performance-tuning ~/.claude/skills/leo-performance-tuning
```

### Task 6 results (2026-12-13)

Ran `/leo-performance-tuning list` on the DigiKnock portal in worktree `perf-tuning-proof-5a092f`. Outputs, all uncommitted there: the log `.agents/plans/performance-tuning-2026-12-13.md` (9 ranked candidates), the harness `apps/portal/bench/journeys.ts` (built on the existing bench's recorder and seed), and a `benchmark-command` line in `.agents/leo.md`. `git status` showed no app source change. Servers, seed and lock were torn down.

Noise check, 5 runs, 23 metrics: `verdict: drop`, and no metric's delta passed its spread (largest: `save_template_ms`, delta 49, spread 315). Top candidates: the template save calls `router.refresh()` and refetches a 493 KB editor payload; that payload carries every photo inline as base64 (491 KB); list rows prefetch each row's page (18 requests per list). Unmeasured: renders (the counter read 0) and per-endpoint API metrics (the journeys call no REST endpoint).

The run reported 25 points of unclear or wrong skill text. Fixed in `fix(performance-tuning)`:
- `ab-compare`: a floor of the larger of the spread and 1% of median A, so a metric with zero spread cannot veto a win over a few bytes; a `moved:` line, because an identical A/A comparison prints `drop` almost always and the verdict cannot tell a quiet harness from a noisy one; usage text names integers or plain decimals and says to keep stderr.
- `SKILL.md`: the noise check passes on `moved: none`; a metric whose spread is over a quarter of its median cannot be a target; `BENCH_URL` is required; per-journey metric names; a headless-browser script as the driver; reuse an existing benchmark; a journeys fallback; settle measured with a `MutationObserver`; a render counter must read above 0 once; API metrics only for an HTTP API; per-request detail on stderr; setup outside the command, fresh state per run, varied inputs that do not repeat every second run; `install` first, no correctness baseline for `list`; servers as background tasks with their own pid files; sign-in through saved browser storage state; a teardown step `list` also runs; the noise check's A medians are the baseline.
- Not a defect: `leo-setup` had no `benchmark-command` in the run, because DigiKnock loads `leo-setup` from `main`, which gets the field when this branch merges.
