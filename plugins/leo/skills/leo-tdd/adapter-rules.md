# Adapter rules

Read this before the first RED test of a session, and before running a formatter or auto-fix, in `leo-tdd`.

## Rules files

Once per session, before the first RED test, read the files in `rules-files` and `standards-router` from `.agents/leo.md`. When `standards-router` is set, load only the files it routes to for this task. On each GREEN, record the rules the slice applied, named by `rule-id-convention` when one is set (for example `<PREFIX>-NNN`), and cite them in findings and the PR description. A deviation from a rule is named inline where it happens, with its reason.

## Formatting owner

`formatting-owner` says who formats:

- `hook`: do not run a formatter or auto-fix (the `format` and `lint-fix` commands); fix a format or lint error in code you wrote by hand, so the fix is reviewed like any other edit.
- `command`: run the `format` command.
- `none`: match the surrounding style by hand.
