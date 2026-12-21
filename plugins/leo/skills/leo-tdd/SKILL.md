---
name: leo-tdd
description: Use before writing or changing any source code, or creating or editing a test file: a feature, refactor, call-site sweep, plan task or diagnosed bug.
---

# Test-Driven Development (TDD)

**Adapted from:** Superpowers `test-driven-development` (MIT, https://github.com/obra/superpowers) + MattPocock `tdd` (MIT, https://github.com/mattpocock/skills).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

A bug fix starts with `leo-diagnosing-bugs`; come here for its fix and regression test. Its minimised repro becomes the failing test, and a bug is not fixed without a test.

## Overview

Write the test first, watch it fail, then write minimal code to pass: a test you did not watch fail may test the wrong thing. It applies to new features, bug fixes, refactoring and behavior changes. Throwaway prototypes, generated code and configuration files are exceptions: ask the user first.

## Before The First Edit

Read [adapter-rules.md](adapter-rules.md) before the first RED test of a session (the `rules-files` and `standards-router` to read, and the rules to record and cite on each GREEN) and before running a formatter or auto-fix (`formatting-owner`).

## The Iron Law

```
NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST
```

Code written before its test is deleted and rewritten from the failing test, not kept as a reference or adapted: code written first shapes the test to fit it. A test "added later" also breaks the law: it passes at once and shows what the code does, not what it should do. Exploration is fine; throw it away before you start.

An exception needs the user's permission. When a failing test cannot be written or run (no test runner, no way to execute it), stop and ask before writing the code.

## Seams: Where Tests Go (MattPocock)

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Tests live at seams, not against internals.

Before writing any test, write down the seams under test and confirm them with the user. No test is written at an unconfirmed seam. When a plan task names its tests or seams (a brief from `leo-executing-plans`), those are the confirmed seams. Ask: "What's the public interface, and which seams should we test?"

- Production code takes no parameter and exports nothing that only a test uses. When a test needs control, use an override the project already documents (a fake registered through the module's public switch, an environment stub, a stubbed global such as `fetch`, a frozen clock) or a real fixture. An injected clock, or a dependency nothing else can control, is the exception: name it in the seams list.
- Do not replace a parameter with a mock of an internal module path: a file move then breaks the test while behavior is unchanged.
- Before writing a test helper, look in the project's shared test support. A helper a second test file needs moves to shared support; it is not copied.

When the interface shape is in question (module depth, seam placement, what to expose), use `leo-codebase-design` vocabulary.

## Anti-patterns

When writing or changing any test, read [writing-good-tests.md](writing-good-tests.md) first: it covers naming the production change that would fail the test, asserting real behavior over mock behavior, keeping test-only code out of production classes, understanding a dependency's side effects before mocking it, and the three anti-patterns (implementation-coupled, tautological, horizontal slicing).

## The Loop

One seam, one test, one minimal implementation per cycle; the next failing test is for the next slice, not a batch collected in advance. Every new behavior at a confirmed seam gets a test, not every new function, because a test per function pushes you to export internals. Cover edge cases and errors. Cleanup waits until the slices are green.

Existing code has no tests: you are changing it, so add tests for it.

Read [tdd-examples.md](tdd-examples.md) for a RED test example, and when stuck.

### RED: write one failing test

One behavior; "and" in the name, or two behaviors, means a batch: split it and run the cycle twice. The name describes the behavior and shows the intended API. Use real code, with mocks only when unavoidable.

### Verify RED

Run the one test file with the `test` command from `.agents/leo.md`, narrowed to that file (`<test command> path/to/test.test.ts`), not the whole suite. Confirm the test fails (not errors), with the expected message, because the feature is missing (not a typo). A test that passes is testing existing behavior: fix the test. A test that errors: fix the error and re-run until it fails correctly.

### GREEN: minimal code

Write the simplest code that passes the test: no options, backoff or config it does not need, and no refactoring of other code.

### Verify GREEN

Run the same single-file command. Confirm the test passes with pristine output (no errors, warnings). When it fails, fix the code, not the test. After three fix attempts that leave the same test red, stop: rethink the approach or the test's premise, and if that does not help, report BLOCKED with what you tried. 

Never skip, sleep or retry a flaky test until it passes. Find its root cause with `leo-diagnosing-bugs`; with no root cause found, delete the test and say why.

After the last slice and before reporting, run the `test` suite scoped to the affected package and the `typecheck` command, whichever the package defines (with neither, the check the task names). Other tests that fail are fixed now. The full-repo run (`test`, `typecheck`, `lint`) belongs to whoever integrates the work, not to a delegated task.

A test added after the code exists (a gap found in review, a characterization test for code you are not changing; new production code still follows the Iron Law) is proved by mutation: break the behavior its title names, see the test fail at that assertion, restore the code. A test that stays green under that mutation asserts nothing; repair or delete it.

## After The Slices Are Green

Cleanup (remove duplication, improve names, extract helpers) runs on the whole diff, never inside a cycle, since reshaping mid-cycle mixes a behavior change with a structural one. Tests stay green, and no behavior goes uncovered. This is `leo-simplify`, then `leo-trust-but-verify` before any claim of done.
