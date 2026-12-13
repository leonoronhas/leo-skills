# Permissions for unattended runs

`leo-mode` runs unattended only when its limits live in permission settings. Propose an allow and deny list from the commands you resolved, for the user's runtime (in Claude Code, `permissions` in `.claude/settings.json`), and write it only on the user's yes, since it is standing configuration:

- Allow: each resolved check command (`test`, `lint`, `typecheck`, `typecheck-changed`), read-only git (`git status`, `git diff`, `git log`, `git show`, `git -C`), `git worktree add` and `git worktree remove`, and the leo scripts.
- Deny: `git push`, `gh pr merge`, and any publish or deploy command the repo has.

