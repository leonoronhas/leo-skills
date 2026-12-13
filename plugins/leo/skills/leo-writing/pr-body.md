# PR body sections

Use these sections in order, dropping any with nothing to say:

- `## Why`: the intent and approach in one or two short paragraphs.
- `## Scope`: bullets naming real symbols and paths; both sides of a rename. State what is out of scope only when the boundary matters.
- `## Tradeoffs`: only the rejected alternatives a reviewer would ask about.
- `## Blast radius`: one to three sentences on who or what the change touches and why it is safe.
- `## How to revert`: one line, usually `git revert <merge commit>`, plus any data or config step a revert alone does not undo.
- `## Verification`: each real check run and its result. For a performance change, one number in `before → after` form with its unit.
