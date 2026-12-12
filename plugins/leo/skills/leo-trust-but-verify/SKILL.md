---
name: leo-trust-but-verify
description: Verify before claiming done. Use before saying anything is done, fixed, working, passing, implemented or ready. Verdict: PROVEN, NOT YET, CAN'T PROVE.
---

# Trust But Verify

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

The one home of the verdict and of the `verify` call; other skills link here. "It should work" has never been evidence.

## The verdict

| Verdict | Meaning |
|---|---|
| **PROVEN** | A command run fresh in this session, its full output read, and the output matches the claim. |
| **NOT YET** | Not verified. The default, and the verdict for any positive claim without fresh output, whatever its wording. |
| **CAN'T PROVE** | Not verifiable here (an external dependency, no access). Say "CAN'T PROVE: <reason>. What I can verify: <evidence>." |

Never round NOT YET up to PROVEN. A success report from an agent, or a run from earlier in the session, is not evidence: run the command yourself. A verdict on a change also carries a `Standards:` line naming the rule IDs applied per `rule-id-convention`, when it is set, and any deviation with its reason (`Standards: <PREFIX>-003, <PREFIX>-012; deviations: none`), the same list the PR description carries.

## The gate

Before saying "done", "fixed", "working", "passing", "implemented" or "ready": name the command that proves it, run it fresh, read the exit code, failure count and warnings, and make the claim only if the output confirms it, citing it.

- **Checks.** Run this skill's `scripts/verify`. It runs `typecheck-changed` (or `typecheck` when that is blank), `lint`, `test` and `build` from `.agents/leo.md`, fails on leftover `__*` scratch files, and writes a transcript; cite its summary lines and the transcript path. `--full` runs the full `typecheck`, and `--gate` runs the adapter's `gate` instead of the four checks; only `leo-gauntlet`'s final stage passes them. It waits behind a machine-wide lock for up to 30 minutes (`LEO_LOCK_TIMEOUT`), so run it in the background and wait for it rather than polling.
- **Scope.** While iterating, and for a delegated task, run the narrowest checks that cover the change (`typecheck-changed`, the affected tests); the full gate runs once, on the finished tree.
- **"Done" for behavior** means the behavior was driven through the repo's `verify-skill` or `leo-live-check`, not only that tests pass: a claim without a drive is the failure this gate exists for.
- **"Bug fixed"** needs the reproducing test passing and kept as a regression test.
- **Equality** ("identical", "unchanged") needs a byte compare (`cmp` or a checksum) in the evidence, not a read of a diff.
- **"CI will check it"** is not evidence when the project has no working CI: run the local gate and show it.
- **Scratch files** written to make a claim observable start with `__` and are deleted before the verdict; the final `git status --short` shows none.
- **Formatting.** When `formatting-owner` is `hook`, fix a formatting error in your code by hand and re-verify; running `format` or `lint-fix` would rewrite files the hook owns.
