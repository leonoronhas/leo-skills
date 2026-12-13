# Creating the PR (Option 2, step 5)

1. Check for an open PR on the branch first (`gh pr list --head <branch>` or the forge's equivalent). After a timeout or rerun, reuse it and replace its description so the verdict and `Verified:` line match the pushed tree.
2. Otherwise create it against `<base-branch>` with the forge's tooling, following the repo's PR template, ready for review, not draft.
3. Write the description per `leo-writing`, passing its `scripts/prose-lint`. It carries the gauntlet verdict, per-stage status, and the line `Verified: gauntlet <tree> PROVEN` (or `Verified: none` without a passing report), since reports are git-ignored and reviewers cannot see them.
4. Link the issue when `tracker` is set and the branch or plan names an id matching `id-pattern`.
5. Report the URL.
