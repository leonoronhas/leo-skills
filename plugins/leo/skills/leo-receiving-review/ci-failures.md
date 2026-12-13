# Classifying a CI failure

Classify a failure before retrying it:

- A failure in code the diff never touches: check for a stale base with `git merge-base --is-ancestor origin/<base-branch> HEAD`. A stale base needs a rebase; report it rather than retrying.
- Infrastructure or flake: one fresh run, once. An identical second failure was never flake; read the logs.
- A failure in the diff's own code: fix it with a failing test first.
