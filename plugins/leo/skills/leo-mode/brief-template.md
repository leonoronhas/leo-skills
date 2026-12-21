# Brief template

Read when writing a brief.

```
GOAL        one sentence, executable by someone with no chat access
SCOPE       paths it may write, paths it may not, its worktree
CONTEXT     file pointers; upstream reports pasted in full
ACCEPTANCE  checkable criteria, one per line
VERIFY      exact commands from .agents/leo.md, plus known gotchas
TIMEBOX     rough cap; on expiry return partial findings and stop
FORBIDDEN   no push, merge, rebase, or force; no edits outside SCOPE or under .agents/
BAR         this brief is the whole bar: add no check, gate, sign-off or review round;
            hold only for a run failing at this head or a bug a user would hit, and
            report a base-branch problem in one line; a PR body is 40 lines or fewer,
            evidence in a file or comment
REPORT      status, what it ran with output, deviations, follow-ups
STANDING    standing.md, pasted verbatim
```
