---
name: leo-performance-review
description: Performance review of a diff: N+1 queries, paging, bundle size, caching, missing indexes, mobile runtime. Use for performance-focused code review.
---

# Performance Review

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

## Standards

When `standards-router` in `.agents/leo.md` is set, read it, load only the files it routes to for this task, and cite rule IDs per `rule-id-convention` in findings and in the PR description. A deviation from a MUST rule names the rule and the reason where the deviation lives.

## Overview

Runtime performance of the diff: what it makes slower, larger, or more expensive under real data, counting only what the diff adds or worsens. Cleanup is `leo-simplify`, correctness `leo-code-review`, security `leo-security-review`.

Read `data-layer`, `frontend-runtime`, and `mobile-runtime` under Stack in `.agents/leo.md` to know which checks apply; skip a check whose stack is absent.

## Scope

Diff against `base-branch` and count changed lines. Under 50: run only N+1 and Paging correctness. 50 or more: run every check.

## Checks

### N+1

- [ ] A query or network request inside a loop, `map`, or per-row render or resolver
- [ ] A list item component that fetches its own data instead of receiving a batch
- [ ] Related rows loaded one parent at a time where one join, `IN` list, or batch call would do
- [ ] Handlers that call the data layer once per input item

### Paging correctness

- [ ] Large reads are bounded by a page size, limit, or cursor; no unbounded read of a growing table
- [ ] Loops end on a short page or an explicit end marker, never on "empty page" alone or a fixed count
- [ ] Loops survive a past-the-end range error: some data layers error rather than return empty when the offset passes the last row
- [ ] Sort order is stable and unique (tie-break on a unique column), so pages neither skip nor repeat rows
- [ ] Only needed columns are selected; no wide-row reads to use one field

### Bundle size

- [ ] Run `bundle-budget-command` from `.agents/leo.md` when set; a failure is a finding
- [ ] When unset, run `build` on the base branch and on the head and compare output sizes; report any entry that grew noticeably
- [ ] New heavy dependency in an entry chunk where a lighter or native alternative exists
- [ ] Heavy, rarely used surfaces (editors, charts, admin panels) load lazily rather than in the entry bundle
- [ ] Imports allow tree-shaking (ES modules, named imports, no whole-library imports)

### Caching

- [ ] The same request issued repeatedly with identical inputs in one view or flow
- [ ] Missing or unstable cache keys: keys built inline, or missing an input the result depends on
- [ ] Cache with no expiry or invalidation after a write (stale forever), no size cap or eviction while its keys come from open-ended input, or expiry so short it refetches on every render or focus
- [ ] Server data held in component state plus an effect instead of a shared query cache
- [ ] Cache written directly after a mutation with no invalidation of the derived queries
- [ ] Cacheable responses missing cache headers

### Requests and payloads

- [ ] Data sent for UI the user has not opened: a closed dialog or drawer, a collapsed panel, unused fields or translations, or full records where the screen shows a preview. Load it when the UI opens, or send a preview and fetch detail on demand
- [ ] Polling or refetching that keeps running while the tab or screen is hidden, and fetches for a closed picker or tab
- [ ] Independent requests awaited one after another where they could be issued together
- [ ] A save, create or delete that blocks the UI until a full list refetch returns, where patching the local cache and refetching in the background would do; the derived queries are still invalidated, per Caching

### Missing indexes

- [ ] A new filter, join, or sort on a column that no index covers
- [ ] A new index-worthy foreign key or lookup column added without an index
- [ ] Run `index-check-command` from `.agents/leo.md` when set. When unset, read the schema or migration files for an index on each new filter or sort column, and use the data layer's plan tooling on the query when you can reach a database
- [ ] Never run heavy plan analysis against production

### Server hot path

- [ ] Synchronous I/O or CPU-heavy work inside a request handler stalls every concurrent request
- [ ] Large payloads buffered whole in memory instead of streamed
- [ ] A database transaction held open across a network call to another service

### Mobile runtime pitfalls

Only when `mobile-runtime` is set.

- [ ] APIs the runtime does not support or supports partially, such as `Intl` formatters, timezone conversion, or newer built-ins; check the runtime's compatibility docs, since a dependency bump can break these silently
- [ ] Large synchronous JS work on the main thread: parse, sort, or format of big lists during render or gesture
- [ ] Long lists rendered with a scroll container plus `map` instead of a virtualized list
- [ ] Row renderers recreated each render (inline components, new function props on every row)
- [ ] Unoptimized or uncached images; full-size images in thumbnails

## Rule IDs

When `rule-id-convention` names the typescript-standards IDs (`NODE-NNN`, `REACT-NNN`), these checks map to:

| Check | Rule |
|---|---|
| Server hot path: CPU-heavy work | `NODE-009` |
| Server hot path: buffering | `NODE-010` |
| Server hot path: transaction across external call | `NODE-020` |
| Caching: server state in a query cache | `REACT-008` |
| Stable list keys | `REACT-010` |
| Memoize only what is measured | `REACT-011` |
| Bundle: lazy heavy surfaces | `REACT-017` |

For any other convention, cite its own IDs per the Standards section.

## Findings

Same shape as `leo-code-review`, one line each: `file:line, severity (blocker/high/medium/low), confidence 0-100, failure scenario`, with severity as `leo-code-review` defines it.

The failure scenario names the data size or load that hurts and what the user or system sees, e.g. "1 query per row; 500 customers means 501 round trips on page load". A finding without one is not a finding. Measured numbers beat estimates; say which you have.

Rank by severity. Drop style opinions and speculative micro-optimizations.

## Verdict

**FAIL** on any finding at high severity or above, otherwise **PASS**. List medium and low findings either way.

## Integration

- Runs as the performance stage of `leo-gauntlet`; standalone: "performance review this PR"
- Complements `leo-code-review` and `leo-security-review` (different axes)
