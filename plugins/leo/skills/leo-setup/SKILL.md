---
name: leo-setup
description: Use first in any repo without `.agents/leo.md`, or when project facts changed. Inspects the repo and writes the adapter every leo-* skill reads.
---

# Leo Setup

**Original.**

The skills ship the method; the repo supplies the facts. This skill writes those facts down once, in `.agents/leo.md`, so no other skill guesses a command, a branch, or a path.

<!-- leo:subagent-model -->
**Subagent model.** Do the work yourself by default. Delegate when it pays: independent pieces that can run in parallel, a wide search or long read whose details you will not need again, or a run whose output would flood your context. Keep small work inline: one-file edits, git and gh commands, reading a diff, posting a comment. A delegated agent gets a whole coherent piece (build, check, report), not one step, because each fresh agent pays to rebuild context; hand it what it lacks, not context you already hold, and run standalone `leo-code-review` checks yourself or in a fork. Finished work still gets one independent check: the gauntlet's review and final verify. A delegated agent uses `subagent-model` from `.agents/leo.md` when it is set; otherwise one tier below your own model in the same vendor family, or your own model when you are on the smallest tier or cannot name it.
<!-- /leo:subagent-model -->

## Inspect

Read, do not run, unless a step says otherwise. Independent reads may go to subagents.

| Look at | Yields |
|---|---|
| `package.json` scripts, `Makefile`, `pyproject.toml`, `Cargo.toml`, `go.mod` | `install`, `test`, `lint`, `lint-fix`, `format`, `typecheck`, `build`, `dev` |
| `.github/workflows/` | Which commands CI enforces; the canonical check names; `ci-runs-checks` |
| A monorepo task runner (Turbo, Nx, Bazel, Lerna) | `typecheck-changed`: its form of `typecheck` limited to packages changed against `base-branch` plus their dependents (Turbo `--affected`, `nx affected`). When `typecheck` runs packages in parallel with no cap, note it: several agent sessions type-checking at once can exhaust machine memory, and a concurrency cap (Turbo `--concurrency`) fixes it. Across sessions, `verify`, `base-head` and `commit-proof` already run heavy checks one at a time machine-wide |
| Dev dependencies and scripts for unused-code, cycle, or copy detection | `unused-code`, `cycles`, `copies` |
| `git symbolic-ref refs/remotes/origin/HEAD` | `base-branch` |
| Directories for auth, sessions, permissions, webhooks and secrets; for queries, the data layer, the client bundle and the mobile runtime | `security-paths` and `performance-paths`, as glob lists for `leo-gauntlet`'s path-triggered lanes. Suggest them from the repo's own layout; leave `security-paths` blank to run the security lane on every diff |
| AGENTS.md, CLAUDE.md | `rules-files`, any standards router, `formatting-owner` (a commit hook or a command), issue-ID pattern, risk areas already named |
| `docs/adr/`, `CONTEXT.md` | `adr-dir`, `domain-terms` |
| Lockfiles, framework configs, dependency lists | `data-layer`, `auth`, `vendors`, `frontend-runtime`, `mobile-runtime`, budget and index-check scripts |
| `tsconfig.json` at the root or in any workspace package | Whether the TypeScript standards step below applies |

A value found in two places that disagree is a question, not a pick.

## Propose

Fill every field of the template below from the inspection. Show a table before writing anything:

| Field | Value | Source file |
|---|---|---|

Ask one question per field you cannot infer, one at a time, each with a recommendation. Never guess a command: a wrong value here is repeated by every skill that reads it. Leave a field blank when it does not apply.

Always ask, whatever the inspection found:

- **Risk areas.** Which parts of this system must never change without `leo-grilling`? Names only (e.g. tenancy, payments, outbound sends), never how they could be attacked.
- **Customer-facing globs.** Which paths change something a customer sees or receives: UI directories, public API routes, email, SMS, or PDF templates.

Also ask `specs-plans-tracked` (`yes` or `no`) and, for `login` under Live check, keep the default: the agent never types passwords and asks the user to log in.

**Under `leo-mode`.** Do not hold the run on this interview. Fill every field the inspection supports and leave the rest blank; still never guess a command. Write `.agents/leo.md`, then raise one batched gate in `gates.md` with your proposed values for Risk areas, customer-facing globs, `specs-plans-tracked`, the routing block, and the standards download. Until the user answers, treat every changed path as risky and customer-facing, which runs `leo-grilling`, the Security lane, and `leo-live-check` rather than skipping them. Neither the routing block nor the standards download happens before a yes.

`unused-code`, `cycles` and `copies` are the project's own mechanical checks (unused exports, files and dependencies; import cycles; copied code). Fill them only from tools the repo already has; never add a dependency here. `gate` is the one local command that runs everything CI runs. `ci-runs-checks` is `yes` only when CI runs these commands, and `no` when there is no CI or it skips them; `leo-gauntlet` and `leo-code-review` read these fields.

Do not run the proposed commands: `format` and `lint-fix` rewrite files, and `dev` never exits. Confirm each one resolves instead (the script exists in its manifest, or the binary is on `PATH`) and mark any that do not.

## Write

Create `.agents/leo.md` from the template below with the confirmed values. Keep the template's field names exactly.

It never contains vulnerability details, secrets, tokens, or environment values. Risk areas and vendors are names only. If a value you were about to write looks like a credential, leave it out.

## Ignore

- When `specs-plans-tracked: no`, append the `specs` and `plans` paths to `.gitignore`.
- Always create `.agents/gauntlet/` with a self-ignoring `.gitignore`, so reports never reach a commit and nothing under `.git/` is written:

```bash
mkdir -p .agents/gauntlet
printf '*\n' > .agents/gauntlet/.gitignore
```

## Routing

Skills only fire when the agent picks them; an obvious-looking bug gets fixed without one. The routing block makes the triggers always-on. Ask: "Add the leo routing block to AGENTS.md?" On yes:

- Create `AGENTS.md` at the repo root if it does not exist.
- Insert the block below, or replace the existing block between the markers on a rerun. Leave the rest of the file untouched.
- Claude Code reads `CLAUDE.md`, not `AGENTS.md`. If `CLAUDE.md` is missing, create it containing `@AGENTS.md`. If it exists and neither imports nor links `AGENTS.md`, append a line `@AGENTS.md`.

```markdown
<!-- leo:routing -->
## leo skills

Project facts live in `.agents/leo.md`. Use the matching leo-* skill whenever a row applies.

| Trigger | Skill |
|---|---|
| Any bug, regression, error, crash, failing test, or wrong, broken, or slow behavior: first, before reading or editing code | `leo-diagnosing-bugs` |
| How something works or why it was built this way, before changing it | `leo-explain` |
| Before a feature, behavior change, or UI | `leo-brainstorming` |
| A plan or decision touching a `Risk areas` entry | `leo-grilling` |
| Spec exists, multi-step work ahead | `leo-writing-plans` |
| Plan exists, execute it | `leo-executing-plans` |
| Writing or changing code | `leo-tdd` |
| Before opening a PR | `leo-gauntlet` |
| Before claiming done, fixed, or passing | `leo-trust-but-verify` |
| Wrapping up a branch | `leo-finishing-branch` |
| Writing a reply, PR description, commit message, doc, or code comment | `leo-writing` |
<!-- /leo:routing -->
```

## Rerun

When `.agents/leo.md` already exists, treat it as the baseline. Run Inspect and Propose, then show a diff between the file and the proposed one. Ask before overwriting. Fields the user edited by hand and inspection did not contradict stay as they are.

## TypeScript standards

Applies when `tsconfig.json` exists (at the root or in any workspace package) and no standards router is found. A repo with its own standards keeps them: set `standards-router` to that entry file, set `rule-id-convention` to whatever it uses, and fetch nothing.

Otherwise ask: "Fetch leonoronhas/typescript-standards into docs/standards/?" (the path is confirmable). Nothing is downloaded before a yes. On yes:

```bash
sha=$(git ls-remote https://github.com/leonoronhas/typescript-standards refs/heads/main | cut -f1)
mkdir -p docs/standards
curl -fsSL --max-time 60 "https://codeload.github.com/leonoronhas/typescript-standards/tar.gz/$sha" | tar -xz --strip-components=1 -C docs/standards
test -f docs/standards/AGENTS.md
```

If any step fails, stop and report; do not write the fields. On success set:

- `standards-router: docs/standards/AGENTS.md`
- `standards-source: leonoronhas/typescript-standards@<sha>`
- `rule-id-convention: typescript-standards IDs, e.g. TS-003, SEC-007`

On a rerun with `standards-source` set, read the latest `main` sha the same way. If it equals the recorded one, do nothing. Otherwise fetch it into a temp directory, show `git diff --no-index --stat docs/standards <temp dir>`, and ask before replacing. On yes, replace the directory and update `standards-source` to the new sha.

## Verification skill

When `customer-facing` has entries and `verify-skill` is blank, offer to create one with `leo-verification-skill`, so agents drive the app the same way every time. Under `leo-mode`, the offer goes in the setup gate.

## Permissions for unattended runs

`leo-mode` runs unattended only when its limits live in permission settings. Propose an allow and deny list from the commands you resolved, for the user's runtime (in Claude Code, `permissions` in `.claude/settings.json`), and write it only on the user's yes, since it is standing configuration:

- Allow: each resolved check command (`test`, `lint`, `typecheck`, `typecheck-changed`), read-only git (`git status`, `git diff`, `git log`, `git show`, `git -C`), `git worktree add` and `git worktree remove`, and the leo scripts.
- Deny: `git push`, `gh pr merge`, and any publish or deploy command the repo has.

Under `leo-mode`, the proposal goes in the setup gate.

## Finish

Report: the files written or changed (including `AGENTS.md`/`CLAUDE.md` for routing), the fields left blank and why, commands that did not resolve, and any ignore entries added. Do not commit.

## Template

Write `.agents/leo.md` with exactly these headings and field names:

````markdown
# leo adapter

Project facts for leo-* skills. Written by `leo-setup`; edit freely. Leave a field blank when it does not apply.

## Commands
- install:
- test:
- lint:
- lint-fix:
- format:
- typecheck:
- typecheck-changed:
- build:
- dev:
- unused-code:
- cycles:
- copies:
- gate:
- ci-runs-checks: <yes | no>
- formatting-owner: <hook | command | none>

## Git
- base-branch:
- worktree-dir: .worktrees/

## Paths
- specs: .agents/specs/
- plans: .agents/plans/
- specs-plans-tracked: <yes | no>
- research: docs/research/
- domain-terms: CONTEXT.md
- adr-dir: docs/adr/

## Rules
- rules-files: AGENTS.md
- standards-router:
- standards-source:
- rule-id-convention:

## Issues
- tracker: <linear | github | jira | none>
- id-pattern:

## Risk areas
<!-- Names only, never vulnerability details. A change touching one requires leo-grilling. -->
-

## Stack
- data-layer:
- auth:
- vendors:
- frontend-runtime:
- mobile-runtime:
- bundle-budget-command:
- index-check-command:

## Live check
- dev-url:
- login: ask the user to log in
- verify-skill:
- customer-facing:
  -

## Review lanes
<!-- leo-gauntlet runs Security and Performance only when a diff touches these globs, read from the base branch. A blank security-paths runs Security on every diff. -->
- security-paths:
  -
- performance-paths:
  -

## Agents
- subagent-model:
````
