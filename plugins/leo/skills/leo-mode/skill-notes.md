# Skill notes

Read when running a leo-* skill in this mode.

| Skill | Under leo-mode |
|---|---|
| `leo-setup` | Do not hold the run on the interview: fill what inspection supports, leave the rest blank, never guess a command, write `.agents/leo.md`, then raise one batched gate with proposed Risk areas, customer-facing globs, `specs-plans-tracked`, the routing block, the standards download, the verify-skill offer and the permissions list. Until answered, treat every changed path as risky and customer-facing. No routing block or standards download before a yes. |
| `leo-brainstorming` | The run replaces the interview: answer each question from the repo, the `tracker` issue and the code; pick the approach as a ruling; an `other-vendor` subagent grills the spec with `leo-grilling`. Gate the design only when it touches a `Risk areas` entry or rests on a product or preference call (default in `gates.md`, keep working); otherwise continue to `leo-writing-plans` and list the spec in the final reply. |
| `leo-grilling` | Grill the spec yourself or through an `other-vendor` subagent, answering from the repo first. A question only the user can answer (product, preference, a `Risk areas` entry) goes to `gates.md` with your answer as default; every other open point is a ruling. |
| `leo-diagnosing-bugs` | A request for more than the redacted output, and a bug with no loop possible, are gates that hold that bug while other work continues. The Diagnosis report replaces the Phase 3 checkpoint. When three fixes fail, run a second panel round with the shared premise as the brief; still no convergence is a gate. |
| `leo-tdd` | An exception to test-first is a ruling naming the substitute check, not a question. Record the seams and why as a ruling instead of asking; the gauntlet reviews them. Not knowing how to test is a gate. |
| `leo-untangle-codebase` | Write the additions question to `gates.md` with the default "neither" and keep working; pick up additions only after the answer. Changing an interface other repos or services consume is a gate. |
| `leo-writing-plans` | The run is the request for execution: continue. |
| `leo-executing-plans` | Always in a worktree, so no consent is needed for `base-branch`. Its four stop conditions are gates; rulings go to `decisions.tsv`, not the ledger. |
| `leo-worktrees` | The mode is the consent: create the worktree without asking. A denied `git worktree add`, or an install with nothing documented, is a gate. |
| `leo-receiving-review` | Implement the clear items that do not depend on an unclear one; each unclear item goes to `gates.md` with your best reading as default, holding only related items. A platform limitation or a conflict with the user's decisions is a gate (the problem, your recommendation, what it blocks). Each push wave, and a fourth fix round, is a gate. |
| `leo-live-check` | A missing `dev-url` and a sign-in request are gates; end with `result: fail` and continue other work. |
| `leo-harden` | Write the cut list and the table to `gates.md` and continue with the table as proposed. A missing prerequisite for a row, and a suggestion to cut a feature after 3 failed fixes, are gates; keep fixing the other rows. Remove nothing before a yes. |
| `leo-verification-skill` | A question the repo cannot answer is a gate, and so is opening the maintain PR. |
| `leo-finishing-branch` | Skip the menu and run everything up to the push yourself: commit the gauntlet's edits locally (per `leo-writing`, logged as a ruling), and rule on a blank or doubtful base. A blank `test` is a gate; failing checks still stop. Then one gate: "push `<branch>` to `origin` and open a PR against `<base-branch>`", with the exact commands, the gauntlet verdict, and the PR title and description. Never choose merge or discard yourself. |
| `leo-handoff` | Write to `.agents/leo-mode/<task-slug>/resume.md` and point at `decisions.tsv`, `gates.md` and `standing.md` instead of restating them. |
