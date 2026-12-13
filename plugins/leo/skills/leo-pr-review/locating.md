# Locating a finding

Every finding is published as an inline comment on the diff. Set `end_line` and `suggestion` to `null` whenever they do not apply.

- `line` is the tightest changed head-side line that proves the problem. A location the diff did not change is dropped, taking the finding with it.
- Set `end_line` only when the finding covers a contiguous run of at most 40 lines ending there, every one changed by this diff.
- Set `suggestion` to the exact replacement text for `line` through `end_line` (or `line` alone) when the fix is mechanical and complete. It is published verbatim in a code block for a person or agent to apply by hand, so it must be the whole replacement for that range, indented as the file expects, with no code fences, ellipses, or commentary. Leave it `null` when the fix needs judgment, touches more than that range, or you cannot write it exactly.
