---
name: leo-harden
description: Use when the user asks to harden what they built, such as a feature, a branch, or a whole app that works in the happy case and now has to be dependable. Flags scope to cut, agrees a table of the 5 to 10 things it must do, writes a project-local harden-<name> skill that tests the table and reports, then fixes and reruns until every row passes. Use for /leo-harden, "harden this", or "harden what I built".
argument-hint: "[what to harden; default is the diff against the base branch]"
---

# Leo Harden

**Original.**

## Before you start

Read `.agents/leo.md` first. If it does not exist, run `leo-setup`, then continue.

Fields used: `test`, `dev`, `dev-url`, `login`, `verify-skill`, `base-branch`.

The target is what the user named. With no name, the target is the diff against `base-branch`. If that diff is empty, ask what to harden. Pick a short kebab-case `<name>` for the target; it names the generated skill and the report.

## Rules

- Never target production: not the app, its API, its database, or live vendor keys. If you cannot tell, stop and ask.
- Never type a password. Sign-in follows `login`.
- Never change a row's pass condition to make the row pass. A row that was wrong changes only when the user agrees.
- Stop only what you started.

## 1. Flag scope to cut

Read the target end to end. List every feature, option, flag, code path, and dependency it adds. Ask of each one: "Why would someone care?" The answer names who uses it and what they lose without it. Flag each one that has no answer, or that the target can ship without:

| Cut candidate | Where | Why it can go | What removing it breaks |
|---|---|---|---|

Reasons that count: you cannot say why someone would care, nothing calls it, nobody asked for it, it duplicates something that exists, it serves a case that has not happened, or it is the part most likely to fail and the target still does its job without it.

Flag, do not delete. The user decides each candidate. For each approved cut, remove the code and its tests, then run `test`.

## 2. Agree the table

Write 5 to 10 rows: the things the target has to do, most important first. Anything below row 10 is not tested here.

| # | It must | Why someone cares | How to test it | Passes when |
|---|---|---|---|---|

- Each row is one behavior a user or caller can observe, not an implementation detail.
- `Why someone cares` answers "Why would someone care?" in one sentence: who relies on the behavior and what they lose when it fails. A behavior with no answer leaves the table, and its feature joins the cut candidates in step 1.
- Order the rows by that answer: the behavior whose failure costs the most is row 1.
- `Passes when` is an observable result: a response, a screen state, a file, a row in the database, an exit code. "Works" is not a pass condition.
- At least one row covers a failure path, such as invalid input or an empty state.
- A row you have no way to test says so in `How to test it`, with what is missing.

Show the table and wait for the user to approve or edit it. Do not test before that.

**Under `leo-mode`.** Write the cut list and the table to `gates.md`. Continue with the table as proposed, and make no cut before a yes.

## 3. Write the skill that tests the table

Write `harden-<name>/SKILL.md` in the folder your agent loads project skills from (where an existing project skill lives, when the repo has one). Frontmatter: `name: harden-<name>` and a description naming the target and when to run it. The body has no placeholders:

- **Table.** The approved table, unchanged.
- **Per row.** The exact steps and the evidence to capture. Use an automated test through `test` when one can prove the row. Otherwise drive the target the way its user does. For an app, when `verify-skill` is set, use that skill's Launch, Doctor, Drive, Evidence, and Cleanup sections; otherwise write the launch, drive, and cleanup steps from `dev` and `dev-url`. For a CLI or a library, where `dev` and `dev-url` are blank, the steps are the command or the call, its input, and the output or exit code to compare. When `test` is blank, every row is driven this way.
- **Report.** Written to `.agents/harden/<name>-report.md`, replacing the last run. One line per row: `pass`, `fail`, or `not run`, with the evidence (test name and output, response, screenshot path) and, for a fail, what happened instead. A `not run` row names the prerequisite it lacks. It counts against the total, so the run does not pass. The last line is `harden <name>: <passed>/<total> rows pass`.

Create `.agents/harden/` with a self-ignoring `.gitignore`, as `leo-setup` does for `.agents/gauntlet/`, so reports never reach a commit.

Run the generated skill once and show the user the report.

## 4. Fix and rerun

A `not run` row is not a bug. Ask the user for the missing prerequisite, such as a sign-in or a `dev-url`, and rerun; it does not count as a fix attempt.

For each failing row, find the root cause with `leo-diagnosing-bugs` and land the fix with `leo-tdd`. Then rerun the whole table, not only the fixed row: a fix can break a row that passed.

Count fix attempts per row. When a row still fails after 3 attempts, stop fixing it. Tell the user what you tried and what each attempt showed, and suggest cutting the feature. On a yes, remove the feature and its row, update the generated skill, and rerun. On a no, ask how to proceed.

**Under `leo-mode`.** Write a missing prerequisite or a cut suggestion to `gates.md`, keep fixing the other rows, and remove nothing before a yes.

## 5. Stop

When one run passes every row, stop. Do not add rows, refactor, polish, or start another skill.

Report:

- The cut candidates and what the user decided for each.
- The final table, with the evidence for each row from the last run.
- The path of the generated skill and of the report.
- The files changed.

Do not commit.
