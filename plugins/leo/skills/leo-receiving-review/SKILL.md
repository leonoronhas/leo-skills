---
name: leo-receiving-review
description: Use when receiving code review feedback, before acting on it: check each point technically instead of agreeing or implementing it blindly.
---

# Receiving Review

**Adapted from:** Superpowers `receiving-code-review` (MIT, https://github.com/obra/superpowers).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Review feedback needs technical evaluation, not emotional performance. Findings come from `leo-code-review`, `leo-pr-review`, other reviewers, or the user. Verify each against the code before acting, and ask before assuming.

## Response pattern

1. Read all the feedback, then restate each requirement in your own words, or ask. If any item is unclear, ask before implementing anything: items may be related.
2. Reproduce each finding: write or run the failing case, run the cited command, or read the cited lines and their callers. A finding you cannot reproduce is reported as unverified, not implemented on faith. A bug goes to `leo-diagnosing-bugs` first.
3. Reply with a technical acknowledgment or reasoned pushback, per `leo-writing`.
4. Implement one item at a time, in this order: blocking issues (breaks, security), simple fixes, complex fixes. Test each on its own.

Test with the `test` command from `.agents/leo.md`, scoped to the affected package; run `typecheck-changed` (or `typecheck` when blank) and `lint` when set. Full runs happen once, in `leo-gauntlet`'s final stage.

## By source

- **The user:** trusted as intent. A factual claim in it ("this is the bug") is still checked against the code.
- **External reviewers:** before implementing, check the suggestion against this codebase, and push back with technical reasoning when it is wrong. Read `external-reviewers.md` for what to check and when to push back. If it conflicts with the user's prior or architectural decisions, stop and discuss with the user first.
- **"Implement it properly":** grep for actual usage first. If unused, propose removing it (YAGNI) instead of building it out.

## CI and review bots after the PR

**Adapted from:** pstack `babysit` (MIT, https://github.com/backnotprop/pstack).

Work in this order: merge conflicts, review threads, CI.

- **Conflicts.** Report which branch needs a rebase and stop that item. Never rebase, retarget, or force-push from here.
- **Bots.** Treat each bot comment as a claim to verify against the code. Fix real findings with a failing test first. Dismiss noise on the thread with the concrete disproof. Never change code only to quiet a bot. Escalate anything touching security, auth, billing, data, or migrations instead of dismissing it.
- **CI.** Read `ci-failures.md` and classify a failure before retrying it.
- Batch every fix into one push wave.
- Fix a finding reviewers keep raising at its source (a lint rule, a test, a rules-file entry), not only at this site.
- Allow three fix rounds at most for the same finding or failing check. After the third, stop and rethink the approach or hand it to the user.
- Stop when the forge reports the PR mergeable with checks green and no unresolved blocking threads. Never merge from here; merging is the user's call.

## Review thread replies

Reply to inline review comments in the comment thread, not as a top-level PR comment. On GitHub: `gh api repos/{owner}/{repo}/pulls/{pr}/comments/{id}/replies`.
