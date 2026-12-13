# Dispatch details

## Pre-flight scan

Read before Task 1. Write a table to the ledger: one row per pair of tasks that share a file or interface (what one produces, what the other consumes, what you found), and one row per task on whether its text agrees with itself (tests against code, files created against files touched). Flag contradictions with the Global Constraints and anything the plan mandates that a review would call a defect (a test that asserts nothing, a duplicated logic block). Rule on each finding beside its row. "The scan is clean" without those rows is not a scan. The table also says which tasks may run in parallel.

## The dispatch

Read when writing a dispatch. Before dispatching, record BASE (`git rev-parse HEAD`) and the output of `git status --porcelain --ignored`. Then:

- `scripts/task-brief PLAN_FILE N` writes the task's full text to its own file and prints the path. The brief is the only source of requirements and exact values; never make an implementer read the whole plan.
- The dispatch holds: one line on where the task fits; the brief path ("read this first: your requirements, values verbatim"); the files it owns; interfaces and decisions from earlier tasks; your resolution of any ambiguity; any parked finding in the area; and the report path (`task-N-report.md` beside the brief). No prior-task summaries.
- [implementer-prompt.md](implementer-prompt.md) carries the rest: test-first with RED and GREEN evidence, no edits under `.agents/` but the report, no git, no nested agents, no check above the brief. The implementer writes the full report to the file and returns status, files, a one-line test summary and concerns.
- Record the implementer's identity; fix rounds resume it.

Hand artifacts over as files: anything pasted into a dispatch or printed back stays in your context.
