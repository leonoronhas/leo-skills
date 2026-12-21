# AGENTS.md — leo-skills

This repo is a skill suite, not an app. Skills live in `plugins/leo/skills/leo-<name>/SKILL.md`.

## Rules for editing this repo

- This repo is public and general. Plans, specs, eval results, decision notes and anything about a project that uses the skills live outside it; `docs/plans/` and `docs/specs/` are ignored for that reason. The CHANGELOG says what changed for a user, not how it was measured.
- Every project fact a skill needs comes from `.agents/leo.md` in the consuming repo (template: the `## Template` section of `plugins/leo/skills/leo-setup/SKILL.md`). Never hard-code a command, branch, path, vendor, or tracker.
- A skill adapted from upstream carries one attribution line and its upstream appears in `THIRD_PARTY_NOTICES.md`.
- The subagent-model block below lives once, in `leo-setup/SKILL.md`, and must match this copy; every other skill that delegates carries a one-line pointer to it. `scripts/check.mjs` enforces both, plus the `**Adapter:**` line in every skill that names an adapter field and a 20,000-byte limit per SKILL.md:

<!-- leo:subagent-model -->
**Subagent model.** Do the work yourself by default. Delegate when it pays: independent pieces that can run in parallel, a wide search or long read whose details you will not need again, or a run whose output would flood your context. Keep small work inline: one-file edits, git and gh commands, reading a diff, posting a comment. A delegated agent gets a whole coherent piece (build, check, report), not one step, because each fresh agent pays to rebuild context; hand it what it lacks, not context you already hold, and run standalone `leo-code-review` checks yourself or in a fork. Finished work still gets one independent check: the gauntlet's review, whose lanes on a full diff always run as subagents, and its final verify. A delegated agent uses `subagent-model` from `.agents/leo.md` when it is set; otherwise one tier below your own model in the same vendor family, or your own model when you are on the smallest tier or cannot name it.
<!-- /leo:subagent-model -->

- Every change under `plugins/` bumps `version` in `plugins/leo/.claude-plugin/plugin.json` (patch for fixes, minor for new or removed skills and behavior changes) and adds a matching top entry to `CHANGELOG.md`. `check.mjs` checks the entry; `scripts/version-check.mjs <base>` checks the bump. Merging to `main` tags `v<version>` and publishes the entry as a GitHub release.
- After changing a skill `description` or the `leo-setup` routing block, run the trigger eval (README, `Trigger eval`). It costs model usage, so it is not in CI.
- Before committing: `node scripts/check.mjs && node --test 'tests/*.test.mjs' 'ci/pr-review/*.test.mjs' && shellcheck install.sh plugins/leo/skills/*/scripts/*`.

## Which skill when

| Trigger | Skill |
|---|---|
| First use in a repo, or `.agents/leo.md` missing | `leo-setup` |
| User invokes `/leo-mode` for autonomous, multi-agent work | `leo-mode` |
| User invokes `/leo-untangle-codebase` for a whole-codebase refactor | `leo-untangle-codebase` |
| User invokes `/leo-performance-tuning` to measure and speed up a running app | `leo-performance-tuning` |
| How something works or why it was built this way, before changing it | `leo-explain` |
| No scripted way to drive the app, or its verify skill drifted | `leo-verification-skill` |
| Before a feature, behavior change, or UI | `leo-brainstorming` |
| Stress-testing a plan or decision | `leo-grilling` |
| Spec exists, multi-step work ahead | `leo-writing-plans` |
| Plan exists, execute it | `leo-executing-plans` |
| Writing or changing code | `leo-tdd` |
| Any bug, regression, error, failing test, or broken or slow behavior | `leo-diagnosing-bugs` (first, always) |
| Before opening a PR | `leo-gauntlet` |
| Before claiming done | `leo-trust-but-verify` |
| User asks to harden what they built | `leo-harden` |
| Wrapping up a branch | `leo-finishing-branch` |
| Writing a reply, PR description, commit message, doc, or code comment | `leo-writing` |
