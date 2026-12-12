---
name: leo-tdd
description: Use before writing or changing any source or test code: a feature, bug fix, refactor or plan task. Failing test first, then the minimum code to pass.
---

# Test-Driven Development (TDD)

**Adapted from:** Superpowers `test-driven-development` (MIT, https://github.com/obra/superpowers) + MattPocock `tdd` (MIT, https://github.com/mattpocock/skills).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

A bug fix starts with `leo-diagnosing-bugs`; come here for its fix and regression test.

## Overview

Write the test first, watch it fail, then write minimal code to pass. If you did not watch the test fail, you do not know it tests the right thing.

Use it for new features, bug fixes, refactoring and behavior changes. Throwaway prototypes, generated code and configuration files are exceptions: ask the user first.

## Before The First Edit

Once per session, before the first RED test, read the files in `rules-files` and `standards-router` from `.agents/leo.md`. When `standards-router` is set, load only the files it routes to for this task. On each GREEN, record the rules the slice applied, named by `rule-id-convention` when one is set (for example `<PREFIX>-NNN`), and cite them in findings and the PR description. A deviation from a rule is named inline where it happens, with its reason.

`formatting-owner` says who formats. `hook`: do not run a formatter or auto-fix (the `format` and `lint-fix` commands); fix a format or lint error in code you wrote by hand, so the fix is reviewed like any other edit. `command`: run the `format` command. `none`: match the surrounding style by hand.

## The Iron Law

```
NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST
```

Code written before its test is deleted and rewritten from the failing test, not kept as a reference or adapted, because code written first shapes the test to fit it. A test "added later" also breaks the law: it passes at once and shows what the code does, not what it should do. Exploration is fine; throw it away before you start.

An exception needs the user's permission. When a failing test cannot be written or run (no test runner, no way to execute it), stop and ask before writing the code.

## Seams: Where Tests Go (MattPocock)

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Tests live at seams, not against internals. Agreeing seams up front puts testing effort on critical paths and complex logic instead of every edge case.

Before writing any test, write down the seams under test and confirm them with the user. No test is written at an unconfirmed seam. When a plan task names its tests or seams (a brief from `leo-executing-plans`), those are the confirmed seams. Ask: "What's the public interface, and which seams should we test?"

- Production code takes no parameter and exports nothing that only a test uses. When a test needs control, use an override the project already documents (a fake registered through the module's public switch, an environment stub, a stubbed global such as `fetch`, a frozen clock) or a real fixture. An injected clock, or a dependency nothing else can control, is the exception: name it in the seams list.
- Do not replace a parameter with a mock of an internal module path: a file move then breaks the test while behavior is unchanged.
- Before writing a test helper, look in the project's shared test support. A helper a second test file needs moves to shared support; it is not copied.

When the shape of the interface is itself in question (module depth, where the seam belongs, what to expose), use the vocabulary of `leo-codebase-design`.

## Anti-patterns

- **Implementation-coupled:** mocks internal collaborators, tests private methods, or verifies through a side channel (querying the DB instead of the interface). Tell: the test breaks on a refactor that keeps behavior.
- **Tautological:** the assertion recomputes the expected value the way the code does (`expect(add(a,b)).toBe(a+b)`). Take expected values from an independent source: a known-good literal, a worked example, the spec.
- **Horizontal slicing:** all tests first, then all implementation. Bulk tests verify _imagined_ behavior. Work in vertical slices: one test, one implementation, repeat.

When writing or changing any test, read [writing-good-tests.md](writing-good-tests.md):
- Name the production change that would make the test fail, before writing it
- Assert on real behavior, never on mock behavior
- Keep test-only code in test utilities, out of production classes
- Understand a dependency's side effects before mocking it

## The Loop

One seam, one test, one minimal implementation per cycle. Two behaviors in one RED test is a batch: split it and run the cycle twice. Every new behavior at a confirmed seam gets a test, not every new function, because a test per function pushes you to export internals. Cover edge cases and errors. Cleanup waits until the slices are green, since reshaping mid-cycle mixes a behavior change with a structural one.

### RED: write one failing test

One behavior; "and" in the name means split it. The name describes the behavior and shows the intended API. Use real code, with mocks only when unavoidable.

```typescript
// Clear name, real behavior, one thing; a bad test asserts on a mock instead
test('retries failed operations 3 times', async () => {
  let attempts = 0;
  const operation = () => {
    attempts++;
    if (attempts < 3) throw new Error('fail');
    return 'success';
  };
  expect(await retryOperation(operation)).toBe('success');
  expect(attempts).toBe(3);
});
```

### Verify RED

Run the one test file with the `test` command from `.agents/leo.md`, narrowed to that file, not the whole suite.

```bash
<test command> path/to/test.test.ts
```

Confirm the test fails (not errors), with the expected message, because the feature is missing (not a typo). A test that passes is testing existing behavior: fix the test. A test that errors: fix the error and re-run until it fails correctly.

### GREEN: minimal code

Write the simplest code that passes the test. Add no options, backoff or config that a "3 times" retry does not need, and do not refactor other code.

### Verify GREEN

Run the same single-file command. Confirm the test passes with pristine output (no errors, warnings).

When the test fails, fix the code, not the test. After three fix attempts that leave the same test red, stop: rethink the approach or the test's premise, and if that does not help, report BLOCKED with what you tried. A fourth attempt at the same approach mostly burns tokens on a wrong one.

Never skip, sleep or retry a flaky test until it passes. Find its root cause with `leo-diagnosing-bugs`; with no root cause found, delete the test and say why.

After the last slice and before reporting, run the `test` suite scoped to the affected package and the `typecheck` command, whichever of the two the package defines. A change with neither runs the check the task names. Other tests that fail are fixed now. The full-repo run (`test`, `typecheck`, `lint`) belongs to whoever integrates the work, not to a delegated task.

A test added after the code exists (a gap found in review, a characterization test for code you are not changing; new production code still follows the Iron Law) is proved by mutation: break the behavior its title names, see the test fail at that assertion, restore the code. A test that stays green under that mutation asserts nothing; repair or delete it.

### Repeat

Write the next failing test for the next slice, not a batch collected in advance.

## After The Slices Are Green

Cleanup runs on the whole diff, never inside a cycle: remove duplication, improve names, extract helpers. Tests stay green, and no behavior goes uncovered. This is `leo-simplify`, then `leo-trust-but-verify` before any claim of done.

## When Stuck

- Don't know how to test: write the wished-for API and the assertion first. Ask the user.
- Test too complicated: the design is too complicated; simplify the interface.
- Must mock everything: the code is too coupled; use dependency injection.
- Test setup huge: extract helpers; if still complex, simplify the design.
- Existing code has no tests: you are changing it, so add tests for it.

## Debugging Integration

For a bug, run `leo-diagnosing-bugs` first; its minimised repro becomes the failing test. A bug is not fixed without a test.
