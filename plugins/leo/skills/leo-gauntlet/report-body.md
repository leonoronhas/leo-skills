# Report body

After the findings table, the report holds:

1. Carry forward earlier findings whose code is unchanged, with their status, when the report is for a new tree.
2. Per-stage status: `ran`, `skipped: <reason>` (cite the earlier run for a fingerprint skip) or `not run: <reason>`, the count fixed, and for stage 2 `scale: small` or `scale: full`.
3. Edit list: every file the gauntlet changed, and why.
4. A finding that recurs across runs or branches is also fixed at its source (a lint rule, a test, a rules-file entry), or listed as a follow-up that does.
