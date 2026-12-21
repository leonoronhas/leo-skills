---
name: leo-harden
description: Use when the user asks to harden what they built: cuts scope, agrees a 5 to 10 row must-do table, tests it until every row passes. For /leo-harden.
argument-hint: "[what to harden; default is the diff against the base branch]"
---

# Leo Harden

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Fields used: `test`, `dev`, `dev-url`, `login`, `verify-skill`, `base-branch`, `domain-terms`, `adr-dir`.

The target is what the user named. With no name, the target is the diff against `base-branch`. If that diff is empty, ask what to harden. Pick a short kebab-case `<name>` for the target; it names the generated skill and the report.

## Rules

- Never target production: not the app, its API, its database, or live vendor keys. If you cannot tell, stop and ask.
- Never type a password. Sign-in follows `login`.
- Never change a row's pass condition to make the row pass. A row that was wrong changes only when the user agrees.
- Stop only what you started. Never use a database, port, or service that another project on the machine is using.

## 1. Flag scope to cut

Read the target end to end. List every feature, option, flag, code path, and dependency it adds. Ask of each one: "Why would someone care?" The answer names who uses it and what they lose without it. Flag each one that has no answer, or that the target can ship without:

| Cut candidate | Where | Why it can go | What removing it breaks |
|---|---|---|---|

Reasons that count: you cannot say why someone would care, nothing calls it, nobody asked for it, it duplicates something that exists, it serves a case that has not happened, or it is the part most likely to fail and the target still does its job without it.

While you read, note every part of the target that is a fake, a stub, or not built. A table that passes around such a part proves less than it seems to, and the user has to know that before approving it.

Flag, do not delete. The user decides each candidate. For each approved cut, remove the code and its tests, then run `test`.

## 2. Agree the table

Write 5 to 10 rows: the things the target has to do, most important first. Anything below row 10 is not tested here.

| # | It must | Why someone cares | How to test it | Passes when |
|---|---|---|---|---|

- Each row is one behavior a user or caller can observe, not an implementation detail.
- `Why someone cares` answers "Why would someone care?" in one sentence: who relies on the behavior and what they lose when it fails. A behavior with no answer leaves the table, and its feature joins the cut candidates in step 1.
- Order the rows by that answer: the behavior whose failure costs the most is row 1.
- `Passes when` is an observable result: a response, a screen state, a file, a row in the database, an exit code. "Works" is not a pass condition.
- `Passes when` has one reading. Say who observes the result and where. "Refused with the reason" has two readings: the caller gets an error code, or a person is shown the reason. Write the one you mean.
- Check each row against `domain-terms` and the records under `adr-dir`. A row that contradicts a recorded decision does not go in the table as a requirement. Rewrite it to match the decision, or ask the user whether the decision still stands.
- At least one row covers a failure path, such as invalid input or an empty state.
- A row you have no way to test says so in `How to test it`, with what is missing.

With the table, show two more things:

- **What a pass will not prove.** The parts noted in step 1 as a fake, a stub, or not built.
- **What this machine lacks to run the tests.** Check, without installing or starting anything: the runtime version the repo requires, installed dependencies, the local environment file, and whether the ports and local services it needs are free. List each gap and how you would close it.

Wait for the user to approve or edit the table and the setup. Do not test or set anything up before that.

## 3. Write the skill that tests the table

First run `test` once, before changing anything. A test that fails now is pre-existing: name it in the report and do not fix it unless it blocks a row. Then, for each row, look for an existing test that already proves its pass condition, and read the test body to confirm it does. The generated skill points at that test. Write a new test only for what no existing test proves.

Write `harden-<name>/SKILL.md` in the folder your agent loads project skills from (where an existing project skill lives, when the repo has one). Frontmatter: `name: harden-<name>` and a description naming the target and when to run it. The body has no placeholders:

- **Table.** The approved table, unchanged.
- **Per row.** The exact steps and the evidence to capture. Use an automated test through `test` when one can prove the row. Otherwise drive the target the way its user does. For an app, when `verify-skill` is set, use that skill's Launch, Doctor, Drive, Evidence, and Cleanup sections; otherwise write the launch, drive, and cleanup steps from `dev` and `dev-url`. For a CLI or a library, where `dev` and `dev-url` are blank, the steps are the command or the call, its input, and the output or exit code to compare. When `test` is blank, every row is driven this way.
- **Report.** Written to `.agents/harden/<name>-report.md`, replacing the last run. It opens by naming what the run used in place of the real thing, such as a fake payment provider or a local database, and what is not built. Then one line per row: `pass`, `fail`, or `not run`, with the evidence (test name and output, response, screenshot path) and, for a fail, what happened instead. A `not run` row names the prerequisite it lacks. It counts against the total, so the run does not pass. The last line is `harden <name>: <passed>/<total> rows pass`.

Create `.agents/harden/` with a self-ignoring `.gitignore`, as `leo-setup` does for `.agents/gauntlet/`, so reports never reach a commit.

Run the generated skill once and show the user the report.

## 4. Fix and rerun

A `not run` row is not a bug. Ask the user for the missing prerequisite, such as a sign-in or a `dev-url`, and rerun; it does not count as a fix attempt.

A row that fails because the product is built to do otherwise is not a bug either. When the code, `domain-terms`, or a record under `adr-dir` shows the behavior is intended, the row was wrong. Change nothing: ask the user whether the row or the decision stands.

For each failing row, find the root cause with `leo-diagnosing-bugs` and land the fix with `leo-tdd`. Then rerun the whole table, not only the fixed row: a fix can break a row that passed.

Count fix attempts per row. When a row still fails after 3 attempts, stop fixing it. Tell the user what you tried and what each attempt showed, and suggest cutting the feature. On a yes, remove the feature and its row, update the generated skill, and rerun. On a no, ask how to proceed.

## 5. Stop

When one run passes every row, stop. Do not add rows, refactor, polish, or start another skill.

Report:

- The cut candidates and what the user decided for each.
- The final table, with the evidence for each row from the last run, and any row whose wording changed since it was approved.
- What the passes do not prove: the fakes, the parts not built, and tests that were failing before the run.
- The path of the generated skill and of the report.
- The files changed.

Do not commit.
